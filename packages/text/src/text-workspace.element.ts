import { css, html, LitElement } from 'lit';

/** The workspace for plain text: the editor engine of the site, in the layout of the core. */
export class GwTextWorkspaceElement extends LitElement {
	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			display: flex;
		}
	`;

	override render() {
		return html`<gw-workspace-layout
			><gw-extension-slot type="editorEngine" single></gw-extension-slot
		></gw-workspace-layout>`;
	}
}

customElements.define('gw-text-workspace', GwTextWorkspaceElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-text-workspace': GwTextWorkspaceElement;
	}
}
