import { css, html, LitElement, nothing } from 'lit';
import { GwCommandController, GwLocalizeController } from '@gewrit/core';
import type { GwMenuItemManifest } from '@gewrit/core';

/**
 * One entry of the menu: a button that runs `meta.command`, with the shortcut of the command next to its label.
 * Without a label or an icon of its own, it uses those of the command, and then the name of the manifest.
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

	readonly #localize = new GwLocalizeController(this);
	readonly #command = new GwCommandController(this);

	protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('manifest')) this.#command.command = this.#meta.command;
	}

	protected override render() {
		const meta = this.#meta;
		const label = this.#localize.string(meta.label ?? this.#command.label ?? this.manifest?.name ?? '');
		const icon = meta.icon ?? this.#command.icon;
		const shortcut = this.#command.shortcut;
		return html`<button type="button" ?disabled=${!this.#command.enabled} @click=${this.#run}>
			<span class="label">${icon ? html`<gw-icon name=${icon}></gw-icon>` : nothing}${label}</span>
			${shortcut ? html`<kbd>${shortcut}</kbd>` : nothing}
		</button>`;
	}

	// A manifest from a package may lack `meta`.
	get #meta(): Partial<GwMenuItemManifest['meta']> {
		return this.manifest?.meta ?? {};
	}

	readonly #run = (): Promise<void> => this.#command.run({ focusEditor: true });
}

customElements.define('gw-menu-entry', GwMenuEntryElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-menu-entry': GwMenuEntryElement;
	}
}
