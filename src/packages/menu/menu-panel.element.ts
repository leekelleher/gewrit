import { css, html, LitElement } from 'lit';
import {
	consumeOnce,
	ContextConsumer,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GwLocalizeController,
	GwObserveController,
	observeActive,
} from '@gewrit/core';
import type { GwMenuItemManifest, GwPanelContext, GwPanelManifest } from '@gewrit/core';
import './menu-entry.element.ts';

/** The menu: every `menuItem` extension whose conditions are true, highest weight first, and a button to close it. */
export class GwMenuPanelElement extends LitElement {
	// The panel API sets these two on the element.
	static override properties = { manifest: { attribute: false }, panel: { attribute: false } };

	declare manifest?: GwPanelManifest;
	declare panel?: GwPanelContext;

	static override styles = css`
		:host {
			display: block;
			padding: 0.5rem;
		}

		header {
			display: flex;
			align-items: center;
			justify-content: space-between;
			margin-block-end: 0.5rem;
		}

		h2 {
			margin: 0;
			font-size: inherit;
			font-weight: 600;
		}

		ul {
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}

		.close {
			display: inline-flex;
			align-items: center;
			color: inherit;
			background: transparent;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			padding: 0.25rem;
			font: inherit;
			cursor: pointer;
		}

		.close:hover,
		.close:focus-visible {
			border-color: var(--gw-border, currentColor);
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #items = new GwObserveController<readonly GwMenuItemManifest[]>(this);

	// The registry arrives when the element connects.
	protected readonly registryConsumer = new ContextConsumer(this, {
		context: GW_EXTENSION_REGISTRY_CONTEXT,
		callback: (registry) =>
			this.#items.observe(
				observeActive<GwMenuItemManifest>(registry, 'menuItem', {
					host: this,
					consume: (context) => consumeOnce(this, context),
				}),
			),
	});

	protected override render() {
		const close = this.#localize.term('gw_close');
		return html`<header>
				<h2>${this.#localize.term('menu_title')}</h2>
				<button type="button" class="close" title=${close} aria-label=${close} @click=${() => this.panel?.close()}>
					<gw-icon name="xmark"></gw-icon>
				</button>
			</header>
			<ul>
				${(this.#items.value ?? []).map((item) => html`<li><gw-menu-entry .manifest=${item}></gw-menu-entry></li>`)}
			</ul>`;
	}
}

customElements.define('gw-menu-panel', GwMenuPanelElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-menu-panel': GwMenuPanelElement;
	}
}
