import { ContextConsumer, GW_DOCUMENT_CONTEXT, GwLocalizeController } from '@gewrit/core';
import type { GwCollection, GwDocumentManager, GwDocumentSummary, GwModalContext } from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { messageOf } from './errors.ts';
import { modalStyles } from './styles.ts';
import type { DocumentRef } from './tokens.ts';

/**
 * The content of the document drawer: a collection select, a filter and the list of documents.
 * It gets `.data` (the document that is open) and `.modal` from `openModal()`, and closes with the document the user chose.
 */
export class GwDocumentBrowserElement extends LitElement {
	static override properties = {
		data: { attribute: false },
		modal: { attribute: false },
		_collections: { state: true },
		_selected: { state: true },
		_documents: { state: true },
		_filter: { state: true },
		_loading: { state: true },
		_error: { state: true },
	};

	static override styles = [
		modalStyles,
		css`
			ul {
				list-style: none;
				margin: 0;
				padding: 0;
			}

			li button {
				display: block;
				width: 100%;
				text-align: left;
				border-color: transparent;
				overflow-wrap: anywhere;
			}

			li button[aria-current='true'] {
				background: var(--gw-surface, transparent);
				border-color: var(--gw-border, currentColor);
			}

			small {
				display: block;
				opacity: 0.75;
			}
		`,
	];

	declare data: Partial<DocumentRef>;
	declare modal?: GwModalContext<DocumentRef>;
	declare _collections: GwCollection[];
	declare _selected: string;
	declare _documents: GwDocumentSummary[];
	declare _filter: string;
	declare _loading: boolean;
	declare _error: string;

	readonly #localize = new GwLocalizeController(this);
	#documentManager?: GwDocumentManager;
	#generation = 0;

	constructor() {
		super();
		this.data = {};
		this._collections = [];
		this._selected = '';
		this._documents = [];
		this._filter = '';
		this._loading = true;
		this._error = '';
		new ContextConsumer(this, {
			context: GW_DOCUMENT_CONTEXT,
			callback: (manager) => {
				this.#documentManager = manager;
				void this.#start();
			},
		});
	}

	// The drawer is already open when the first render is done. Start in the filter.
	protected override firstUpdated(): void {
		this.renderRoot.querySelector('input')?.focus();
	}

	async #start(): Promise<void> {
		try {
			this._collections = await this.#documentManager!.collections();
		} catch (error) {
			this._loading = false;
			this._error = messageOf(error);
			return;
		}
		const open = this.data.collection;
		this._selected = this._collections.find((c) => c.id === open)?.id ?? this._collections[0]?.id ?? '';
		await this.#loadList();
	}

	async #loadList(): Promise<void> {
		const generation = ++this.#generation;
		this._loading = true;
		this._error = '';
		let documents: GwDocumentSummary[] = [];
		let error = '';
		try {
			documents = this._selected ? await this.#documentManager!.list(this._selected) : [];
		} catch (cause) {
			error = messageOf(cause);
		}
		// The user may have picked another collection while this one loaded.
		if (generation !== this.#generation) return;
		this._documents = documents;
		this._error = error;
		this._loading = false;
	}

	#choose(id: string): void {
		this.modal?.close({ collection: this._selected, id });
	}

	protected override render() {
		const query = this._filter.trim().toLowerCase();
		const shown = this._documents.filter((d) => !query || `${d.id} ${d.title}`.toLowerCase().includes(query));
		const { collection, id } = this.data;
		return html`
			<h2>${this.#localize.term('doc_browse')}</h2>
			<label for="collection">${this.#localize.term('doc_collection')}</label>
			<select
				id="collection"
				@change=${(event: Event) => {
					this._selected = (event.target as HTMLSelectElement).value;
					void this.#loadList();
				}}
			>
				${this._collections.map(
					(c) => html`<option value=${c.id} ?selected=${c.id === this._selected}>${c.label}</option>`,
				)}
			</select>
			<input
				type="search"
				autocomplete="off"
				placeholder=${this.#localize.term('doc_filter')}
				aria-label=${this.#localize.term('doc_filter')}
				.value=${this._filter}
				@input=${(event: Event) => (this._filter = (event.target as HTMLInputElement).value)}
			/>
			${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}
			${
				this._loading
					? html`<p>${this.#localize.term('doc_loading')}</p>`
					: shown.length === 0 && !this._error
						? html`<p>${this.#localize.term('doc_empty')}</p>`
						: nothing
			}
			<ul>
				${repeat(
					shown,
					(d) => d.id,
					(d) => html`
						<li>
							<button
								type="button"
								aria-current=${this._selected === collection && d.id === id ? 'true' : 'false'}
								@click=${() => this.#choose(d.id)}
							>
								${d.id}${d.title ? html`<small>${d.title}</small>` : nothing}
							</button>
						</li>
					`,
				)}
			</ul>
		`;
	}
}

customElements.define('gw-document-browser', GwDocumentBrowserElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-document-browser': GwDocumentBrowserElement;
	}
}
