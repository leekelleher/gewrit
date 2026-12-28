import { ContextConsumer, GwLocalizeController } from '@gewrit/core';
import type { GwModalContext } from '@gewrit/core';
import { html, LitElement, nothing } from 'lit';
import { modalStyles } from './styles.ts';
import type { DocumentRef, SaveAsData } from './tokens.ts';
import { GW_DOCUMENT_CONTEXT, isDocumentId } from '@gewrit/documents';
import type { GwCollection } from '@gewrit/documents';

/**
 * The content of the "Save as" dialog, which a new document needs for its first save: a collection and a filename.
 * It gets `.data` (`SaveAsData`) and `.modal` from `openModal()`.
 */
export class GwDocumentSaveAsElement extends LitElement {
	static override properties = {
		data: { attribute: false },
		modal: { attribute: false },
		_collections: { state: true },
		_invalid: { state: true },
	};

	static override styles = modalStyles;

	declare data: SaveAsData;
	declare modal?: GwModalContext<DocumentRef>;
	declare _collections: GwCollection[];
	declare _invalid: boolean;

	readonly #localize = new GwLocalizeController(this);

	constructor() {
		super();
		this.data = { id: '' };
		this._collections = [];
		this._invalid = false;
		new ContextConsumer(this, {
			context: GW_DOCUMENT_CONTEXT,
			subscribe: true,
			callback: (manager) => {
				// Without collections the dialog still works: it cannot save, and the user can cancel.
				void manager.collections().then(
					(collections) => (this._collections = collections),
					() => undefined,
				);
			},
		});
	}

	// The dialog is already open when the first render is done. Start in the filename, selected, for the user to change.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector<HTMLInputElement>('input')?.select();
	}

	#submit(event: SubmitEvent): void {
		event.preventDefault();
		const form = event.target as HTMLFormElement;
		const id = (form.elements.namedItem('id') as HTMLInputElement).value.trim();
		const select = form.elements.namedItem('collection') as HTMLSelectElement | null;
		const collection = select ? select.value : this.data.collection;
		if (!isDocumentId(id) || !collection) {
			this._invalid = !isDocumentId(id);
			return;
		}
		this.modal?.close({ collection, id });
	}

	/** The term that says what is wrong with the filename, if anything is. */
	get #error(): string | undefined {
		if (this._invalid) return 'doc_id_invalid';
		return this.data.taken ? 'doc_id_taken' : undefined;
	}

	protected override render() {
		return html`
			<form @submit=${this.#submit}>
				<h2>${this.#localize.term('doc_save_as')}</h2>
				${
					this.data.fixed
						? nothing
						: html`<label for="collection">${this.#localize.term('doc_collection')}</label>
								<select id="collection" name="collection">
									${this._collections.map(
										(c) => html`<option value=${c.id} ?selected=${c.id === this.data.collection}>${c.label}</option>`,
									)}
								</select>`
				}
				<label for="id">${this.#localize.term('doc_id')}</label>
				<input id="id" name="id" required autocomplete="off" spellcheck="false" .value=${this.data.id} />
				${this.#error ? html`<p class="error" role="alert">${this.#localize.term(this.#error)}</p>` : nothing}
				<div class="buttons">
					<button type="button" @click=${() => this.modal?.close()}>${this.#localize.term('gw_cancel')}</button>
					<button type="submit">${this.#localize.term('doc_save')}</button>
				</div>
			</form>
		`;
	}
}

customElements.define('gw-document-save-as', GwDocumentSaveAsElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-document-save-as': GwDocumentSaveAsElement;
	}
}
