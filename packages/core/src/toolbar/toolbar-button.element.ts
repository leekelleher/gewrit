import { css, html, LitElement, nothing } from 'lit';
import { GwCommandController } from '../commands/command.controller.ts';
import type { GwToolbarItemManifest } from '../extension-registry/manifest-types.ts';
import '../icons/icon.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';

/**
 * The default element of a `toolbarItem`: a button that runs `meta.command`.
 * It shows `meta.icon` if there is one, or else the label. The label is also the tooltip and the accessible name.
 * Without a label or an icon of its own, it uses those of the command. There is no button while the
 * command is not available: it is not registered, or its conditions are false.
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

		button:hover,
		button:focus-visible {
			border-color: var(--gw-border, currentColor);
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #command = new GwCommandController(this);

	protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
		if (changed.has('manifest')) this.#command.command = this.#meta.command;
	}

	// A group of the toolbar hides while all its items are hidden.
	protected override updated(): void {
		this.hidden = !this.#command.available;
	}

	protected override render() {
		if (!this.#command.available) return nothing;
		const meta = this.#meta;
		const label = this.#localize.string(meta.label ?? this.#command.label!);
		const icon = meta.icon ?? this.#command.icon;
		return html`<button type="button" title=${label} aria-label=${label} @click=${this.#run}>
			${icon ? html`<gw-icon name=${icon}></gw-icon>` : label}
		</button>`;
	}

	// A manifest from a package may lack `meta`.
	get #meta(): Partial<GwToolbarItemManifest['meta']> {
		return this.manifest?.meta ?? {};
	}

	readonly #run = (): void => void this.#command.run();
}

customElements.define('gw-toolbar-button', GwToolbarButtonElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-toolbar-button': GwToolbarButtonElement;
	}
}
