import {
	ContextConsumer,
	consumeOnce,
	GW_COMMANDS_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import type { GwDocumentState } from '@gewrit/documents';

/**
 * The footer item that names the open document, such as `blog / 2026-12-18-hello`, with a dot when it has unsaved
 * changes. A new document that has no text yet has no name to show. A click opens the command palette with the documents.
 * It sits at the left of the footer, which is one small line: the button has no box of its own.
 */
export class GwDocumentNameElement extends LitElement {
	static override styles = css`
		:host {
			display: inline-flex;
			min-width: 0;
		}

		button {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			color: inherit;
			background: transparent;
			border: 0;
			padding: 0;
			font: inherit;
			cursor: pointer;
		}

		button:hover,
		button:focus-visible {
			text-decoration: underline;
		}

		button:focus-visible {
			outline: 1px solid var(--gw-border, currentColor);
			outline-offset: 1px;
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #state = new GwObserveController<GwDocumentState>(this);
	readonly #dirty = new GwObserveController<boolean>(this);

	// The document manager arrives when the element connects.
	protected readonly documentConsumer = new ContextConsumer(this, {
		context: GW_DOCUMENT_CONTEXT,
		subscribe: true,
		callback: (documents) => {
			this.#state.observe(documents.state);
			this.#dirty.observe(documents.dirty);
		},
	});

	protected override render() {
		const { collection, id } = this.#state.value ?? {};
		const dirty = this.#dirty.value === true;
		const name = id === undefined ? (dirty ? this.#localize.term('doc_new') : '') : `${collection} / ${id}`;
		if (!name) return nothing;
		return html`<button type="button" title=${this.#localize.term('doc_open')} @click=${this.#open}>
			${name}${dirty ? html` <span role="img" aria-label=${this.#localize.term('doc_unsaved')}>●</span>` : nothing}
		</button>`;
	}

	// The click runs the command that opens the palette for the documents.
	readonly #open = (): void => {
		void consumeOnce(this, GW_COMMANDS_CONTEXT).execute('Gw.Command.Document.Open', this);
	};
}

customElements.define('gw-document-name', GwDocumentNameElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-document-name': GwDocumentNameElement;
	}
}
