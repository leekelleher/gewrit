import { css, html, LitElement } from 'lit';

/** A placeholder for the editor region. */
export class GwSandboxEditorElement extends LitElement {
	static override styles = css`
		:host {
			display: flex;
			flex: 1;
		}

		textarea {
			flex: 1;
			border: 0;
			padding: 1rem;
			resize: none;
			color: inherit;
			background: transparent;
			font: inherit;
			outline: none;
		}
	`;

	override render() {
		return html`<textarea aria-label="Sandbox editor" placeholder="Sandbox editor"></textarea>`;
	}
}

customElements.define('gw-sandbox-editor', GwSandboxEditorElement);
