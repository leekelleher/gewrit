import type { GwToolbarItemManifest } from '@gewrit/core';
import { html, LitElement } from 'lit';
import { applyStoredScheme } from './theme.ts';

/**
 * The toolbar button of the theme. It is the core button, and it also applies the choice of the user to the page
 * when it connects, which is at boot: a package has no other code that runs at load.
 */
export class GwThemeToggleElement extends LitElement {
	static override properties = { manifest: { attribute: false } };

	declare manifest?: GwToolbarItemManifest;

	override connectedCallback(): void {
		super.connectedCallback();
		applyStoredScheme();
	}

	protected override render() {
		return html`<gw-toolbar-button .manifest=${this.manifest}></gw-toolbar-button>`;
	}
}

customElements.define('gw-theme-toggle', GwThemeToggleElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-theme-toggle': GwThemeToggleElement;
	}
}
