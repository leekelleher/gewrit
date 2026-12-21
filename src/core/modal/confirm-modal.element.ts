import { css, html, LitElement, nothing } from 'lit';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import type { GwConfirmData } from './confirm.ts';
import type { GwModalContext } from './open-modal.ts';

/** The content of the modal that `confirm()` opens. It gets `.data` and `.modal` from `openModal()`. */
export class GwConfirmModalElement extends LitElement {
	static override properties = {
		data: { attribute: false },
		modal: { attribute: false },
	};

	static override styles = css`
		:host {
			--gw-confirm-accent: var(--gw-border, currentColor);
			display: block;
			padding: 1rem 1.25rem;
			min-width: 18rem;
			border-left: 0.25rem solid var(--gw-confirm-accent);
		}

		:host([color='positive']) {
			--gw-confirm-accent: var(--gw-positive);
		}

		:host([color='warning']) {
			--gw-confirm-accent: var(--gw-warning);
		}

		:host([color='danger']) {
			--gw-confirm-accent: var(--gw-danger);
		}

		strong {
			display: block;
			margin-bottom: 0.25rem;
		}

		p {
			margin: 0 0 1rem;
		}

		.buttons {
			display: flex;
			justify-content: flex-end;
			gap: 0.5rem;
		}

		button {
			color: inherit;
			background: transparent;
			border: 1px solid var(--gw-border, currentColor);
			border-radius: 0.25rem;
			padding: 0.25rem 0.75rem;
			font: inherit;
			cursor: pointer;
		}

		button.confirm {
			border-color: var(--gw-confirm-accent);
		}
	`;

	declare data?: GwConfirmData;
	declare modal?: GwModalContext<boolean>;

	readonly #localize = new GwLocalizeController(this);

	// The dialog is already open when the first render is done. Start on Cancel, so that Enter destroys nothing.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector<HTMLButtonElement>('button.cancel')?.focus();
	}

	protected override willUpdate(): void {
		if (this.data?.color) this.setAttribute('color', this.data.color);
	}

	protected override render() {
		const data = this.data;
		const confirmLabel = data?.confirmLabel
			? this.#localize.string(data.confirmLabel)
			: this.#localize.term('gw_confirm');
		return html`
			${data?.headline ? html`<strong>${this.#localize.string(data.headline)}</strong>` : nothing}
			<p>${data ? this.#localize.string(data.message) : nothing}</p>
			<div class="buttons">
				<button type="button" class="cancel" @click=${() => this.modal?.close(false)}>
					${this.#localize.term('gw_cancel')}
				</button>
				<button type="button" class="confirm" @click=${() => this.modal?.close(true)}>${confirmLabel}</button>
			</div>
		`;
	}
}

customElements.define('gw-confirm-modal', GwConfirmModalElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-confirm-modal': GwConfirmModalElement;
	}
}
