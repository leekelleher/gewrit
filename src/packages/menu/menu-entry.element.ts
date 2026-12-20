import { css, html, LitElement, nothing } from 'lit';
import {
	consumeOnce,
	ContextConsumer,
	describeStep,
	GW_COMMANDS_CONTEXT,
	GW_EDITOR_CONTEXT,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwCommandsManager, GwKeybindingManifest, GwMenuItemManifest } from '@gewrit/core';

/**
 * One entry of the menu: a button that runs `meta.command`, with the shortcut of the command next to its label.
 * The button is disabled while the command is not enabled. After the command ran, the focus goes back to the editor.
 */
export class GwMenuEntryElement extends LitElement {
	static override properties = { manifest: { attribute: false } };

	declare manifest?: GwMenuItemManifest;

	static override styles = css`
		button {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			width: 100%;
			color: inherit;
			background: transparent;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			padding: 0.25rem 0.5rem;
			font: inherit;
			text-align: start;
			cursor: pointer;
		}

		button:hover:enabled,
		button:focus-visible {
			border-color: var(--gw-border, currentColor);
		}

		button:disabled {
			opacity: 0.4;
			cursor: default;
		}

		.label {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
		}

		kbd {
			font: inherit;
			font-size: 0.75em;
			line-height: 1;
			padding: 0.2em 0.4em;
			white-space: nowrap;
			border: 1px solid var(--gw-border, currentColor);
			border-bottom-width: 2px;
			border-radius: 0.25rem;
			opacity: 0.7;
		}
	`;

	#commands?: GwCommandsManager;
	readonly #localize = new GwLocalizeController(this);
	readonly #enabled = new GwObserveController<boolean>(this);
	readonly #keybindings = new GwObserveController<readonly GwKeybindingManifest[]>(this);

	// The commands and the registry arrive when the element connects.
	protected readonly commandsConsumer = new ContextConsumer(this, {
		context: GW_COMMANDS_CONTEXT,
		callback: (commands) => {
			this.#commands = commands;
			this.#follow();
		},
	});

	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) => this.#keybindings.observe(registry.byType<GwKeybindingManifest>('keybinding')),
	});

	protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('manifest')) this.#follow();
	}

	protected override render() {
		const meta = this.#meta;
		const label = this.#localize.string(meta.label ?? this.manifest?.name ?? '');
		const disabled = !meta.command || this.#enabled.value === false;
		const shortcut = this.#shortcut;
		return html`<button type="button" ?disabled=${disabled} @click=${this.#run}>
			<span class="label">${meta.icon ? html`<gw-icon name=${meta.icon}></gw-icon>` : nothing}${label}</span>
			${shortcut ? html`<kbd>${shortcut}</kbd>` : nothing}
		</button>`;
	}

	// A manifest from a package may lack `meta`.
	get #meta(): Partial<GwMenuItemManifest['meta']> {
		return this.manifest?.meta ?? {};
	}

	// The first keybinding of the command, as the user knows it: `Ctrl+K U`.
	get #shortcut(): string {
		const command = this.#meta.command;
		const binding = this.#keybindings.value?.find((keybinding) => keybinding.meta.command === command);
		return binding
			? binding.meta.key
					.split(' ')
					.map((step) => describeStep(step))
					.join(' ')
			: '';
	}

	#follow(): void {
		const command = this.#meta.command;
		this.#enabled.observe(this.#commands && command ? this.#commands.isEnabled(command, this) : undefined);
	}

	readonly #run = async (): Promise<void> => {
		const command = this.#meta.command;
		if (!this.#commands || !command) return;
		await this.#commands.execute(command, this);
		consumeOnce(this, GW_EDITOR_CONTEXT).current.get()?.focus();
	};
}

customElements.define('gw-menu-entry', GwMenuEntryElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-menu-entry': GwMenuEntryElement;
	}
}
