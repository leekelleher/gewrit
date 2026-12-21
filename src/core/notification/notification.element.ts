import { css, html, LitElement, nothing } from 'lit';
import { GwLocalizeController } from '../localization/localize.controller.ts';

export type GwNotificationColor = 'default' | 'positive' | 'warning' | 'danger';

/**
 * The content of a notification: an optional headline, a message and a close button.
 * It fires `close` when the user presses the button. `peek()` and `stay()` create it.
 */
export class GwNotificationElement extends LitElement {
	static override properties = {
		headline: { type: String },
		message: { type: String },
		color: { type: String, reflect: true },
	};

	static override styles = css`
		:host {
			--gw-notification-accent: var(--gw-border, currentColor);
			display: flex;
			align-items: flex-start;
			gap: 0.75rem;
			padding: 0.5rem 0.75rem;
			border-left: 0.25rem solid var(--gw-notification-accent);
		}

		:host([color='positive']) {
			--gw-notification-accent: var(--gw-positive);
		}

		:host([color='warning']) {
			--gw-notification-accent: var(--gw-warning);
		}

		:host([color='danger']) {
			--gw-notification-accent: var(--gw-danger);
		}

		.text {
			flex: 1;
			min-width: 0;
		}

		strong {
			display: block;
		}

		button {
			color: inherit;
			background: transparent;
			border: 0;
			padding: 0 0.25rem;
			font: inherit;
			cursor: pointer;
		}
	`;

	declare headline?: string;
	declare message: string;
	declare color: GwNotificationColor;

	readonly #localize = new GwLocalizeController(this);

	constructor() {
		super();
		this.message = '';
		this.color = 'default';
	}

	protected override render() {
		const close = this.#localize.term('gw_close');
		return html`
			<div class="text">
				${this.headline ? html`<strong>${this.#localize.string(this.headline)}</strong>` : nothing}${this.#localize.string(this.message)}
			</div>
			<button type="button" aria-label=${close} title=${close} @click=${this.#close}>×</button>
		`;
	}

	readonly #close = (): void => {
		this.dispatchEvent(new CustomEvent('close'));
	};
}

customElements.define('gw-notification', GwNotificationElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-notification': GwNotificationElement;
	}
}
