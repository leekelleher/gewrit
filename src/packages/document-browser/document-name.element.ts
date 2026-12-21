import {
	ContextConsumer,
	consumeOnce,
	GW_COMMANDS_CONTEXT,
	GW_DOCUMENT_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwDocumentState } from '@gewrit/core';
import { css, html, LitElement, nothing } from 'lit';

/**
 * The header item that names the open document, such as `blog / 2026-12-18-hello`, with a dot when it has unsaved
 * changes. A new document that has no text yet has no name to show. A click opens the command palette with the documents.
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
			border: 1px solid transparent;
			border-radius: 0.25rem;
			padding: 0.25rem 0.5rem;
			font: inherit;
			cursor: pointer;
		}

		button:hover,
		button:focus-visible {
			border-color: var(--gw-border, currentColor);
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #state = new GwObserveController<GwDocumentState>(this);
	readonly #dirty = new GwObserveController<boolean>(this);

	// The document manager arrives when the element connects.
	protected readonly documentConsumer = new ContextConsumer(this, {
		context: GW_DOCUMENT_CONTEXT,
		callback: (documents) => {
			this.#state.observe(documents.state);
			this.#dirty.observe(documents.dirty);
		},
	});

	protected override render() {
		const { collection, id } = this.#state.value ?? {};
		const dirty = this.#dirty.value === true;
		const name = id === undefined ? (dirty ? this.#localize.term('gw_new_document') : '') : `${collection} / ${id}`;
		if (!name) return nothing;
		return html`<button type="button" title=${this.#localize.term('doc_open')} @click=${this.#open}>
			${name}${dirty ? html` <span role="img" aria-label=${this.#localize.term('doc_unsaved')}>●</span>` : nothing}
		</button>`;
	}

	// The command is the palette package's. Without it, the click does nothing.
	readonly #open = (): void => {
		void consumeOnce(this, GW_COMMANDS_CONTEXT).execute('Gw.Command.Palette.Documents', this);
	};
}

customElements.define('gw-document-name', GwDocumentNameElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-document-name': GwDocumentNameElement;
	}
}
