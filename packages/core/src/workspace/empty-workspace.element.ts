import { css, html, LitElement } from 'lit';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import './workspace-layout.element.ts';

/** The workspace of the core. It shows when no package adds a workspace: the toolbar and the palette still work. */
export class GwEmptyWorkspaceElement extends LitElement {
	static override styles = css`
		:host {
			flex: 1;
			min-width: 0;
			display: flex;
		}

		p {
			margin: auto;
			opacity: 0.7;
		}
	`;

	readonly #localize = new GwLocalizeController(this);

	override render() {
		return html`<gw-workspace-layout><p>${this.#localize.term('gw_workspace_empty')}</p></gw-workspace-layout>`;
	}
}

customElements.define('gw-empty-workspace', GwEmptyWorkspaceElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-empty-workspace': GwEmptyWorkspaceElement;
	}
}
