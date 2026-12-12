import { GwLocalizeController } from '@gewrit/core';
import type { GwModalContext } from '@gewrit/core';
import { html, LitElement } from 'lit';
import { modalStyles } from './styles.ts';

/**
 * The content of the dialog that says a document changed on the server since it was read.
 * It closes with `overwrite` or `reload`, or with nothing when the user cancels. It gets `.modal` from `openModal()`.
 */
export class GwDocumentConflictElement extends LitElement {
	static override properties = {
		modal: { attribute: false },
	};

	static override styles = modalStyles;

	declare modal?: GwModalContext<'overwrite' | 'reload'>;

	readonly #localize = new GwLocalizeController(this);

	// The dialog is already open when the first render is done. Start on Cancel, so that Enter destroys nothing.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector<HTMLButtonElement>('button.cancel')?.focus();
	}

	protected override render() {
		return html`
			<h2>${this.#localize.term('doc_conflict_headline')}</h2>
			<p>${this.#localize.term('doc_conflict_message')}</p>
			<div class="buttons">
				<button type="button" class="cancel" @click=${() => this.modal?.close()}>
					${this.#localize.term('gw_cancel')}
				</button>
				<button type="button" @click=${() => this.modal?.close('reload')}>${this.#localize.term('doc_reload')}</button>
				<button type="button" @click=${() => this.modal?.close('overwrite')}>
					${this.#localize.term('doc_overwrite')}
				</button>
			</div>
		`;
	}
}

customElements.define('gw-document-conflict', GwDocumentConflictElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-document-conflict': GwDocumentConflictElement;
	}
}
