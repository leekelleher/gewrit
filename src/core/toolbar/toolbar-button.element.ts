import { css, html, LitElement } from 'lit';
import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import type { GwCommandsManager } from '../commands/commands.ts';
import { ContextConsumer } from '../context/context.ts';
import type { GwToolbarItemManifest } from '../extension-registry/manifest-types.ts';
import '../icons/icon.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GwObserveController } from '../observe/observe.controller.ts';

/**
 * The default element of a `toolbarItem`: a button that runs `meta.command`.
 * It shows `meta.icon` if there is one, or else the label. The label is also the tooltip and the accessible name.
 * The button is disabled while the command is not enabled.
 */
export class GwToolbarButtonElement extends LitElement {
	static override properties = { manifest: { attribute: false } };

	declare manifest?: GwToolbarItemManifest;

	static override styles = css`
		button {
			display: inline-flex;
			align-items: center;
			color: inherit;
			background: transparent;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			padding: 0.25rem 0.5rem;
			font: inherit;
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
	`;

	#commands?: GwCommandsManager;
	readonly #localize = new GwLocalizeController(this);
	readonly #enabled = new GwObserveController<boolean>(this);

	// The commands arrive when the element connects.
	protected readonly commandsConsumer = new ContextConsumer(this, {
		context: GW_COMMANDS_CONTEXT,
		callback: (commands) => {
			this.#commands = commands;
			this.#follow();
		},
	});

	protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('manifest')) this.#follow();
	}

	protected override render() {
		const meta = this.#meta;
		const label = this.#localize.string(meta.label ?? '');
		const disabled = !meta.command || this.#enabled.value === false;
		return html`<button type="button" title=${label} aria-label=${label} ?disabled=${disabled} @click=${this.#run}>
			${meta.icon ? html`<gw-icon name=${meta.icon}></gw-icon>` : label}
		</button>`;
	}

	// A manifest from a package may lack `meta`.
	get #meta(): Partial<GwToolbarItemManifest['meta']> {
		return this.manifest?.meta ?? {};
	}

	#follow(): void {
		const command = this.#meta.command;
		this.#enabled.observe(this.#commands && command ? this.#commands.isEnabled(command, this) : undefined);
	}

	readonly #run = (): void => {
		const command = this.#meta.command;
		if (this.#commands && command) void this.#commands.execute(command, this);
	};
}

customElements.define('gw-toolbar-button', GwToolbarButtonElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-toolbar-button': GwToolbarButtonElement;
	}
}
