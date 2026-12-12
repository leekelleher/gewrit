import { css, html, LitElement } from 'lit';

/** Throwaway content for modals, panels and notifications. It fires `close` and `stack` events. */
export class GwSandboxContentElement extends LitElement {
	static override properties = {
		heading: { type: String },
		stackable: { type: Boolean },
		closable: { type: Boolean },
	};

	declare heading: string;
	declare stackable: boolean;
	declare closable: boolean;

	static override styles = css`
		:host {
			display: block;
			padding: 1rem;
		}
	`;

	constructor() {
		super();
		this.heading = '';
		this.stackable = false;
		this.closable = false;
	}

	override render() {
		return html`
			<p>${this.heading}</p>
			${
				this.stackable
					? html`<button @click=${() => this.dispatchEvent(new Event('stack'))}>Open another dialog</button>`
					: null
			}
			${this.closable ? html`<button @click=${() => this.dispatchEvent(new Event('close'))}>Close</button>` : null}
		`;
	}
}

customElements.define('gw-sandbox-content', GwSandboxContentElement);
