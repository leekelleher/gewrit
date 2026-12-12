import { GwModalToken } from '@gewrit/core';

/** A document in a collection. */
export interface DocumentRef {
	collection: string;
	id: string;
}

/** The drawer that lists the documents. The data is the document that is open. Resolves to the document the user chose. */
export const DOCUMENT_BROWSER_MODAL = new GwModalToken<Partial<DocumentRef>, DocumentRef>('Gw.Modal.DocumentBrowser', {
	layout: 'drawer',
});

/** Asks where to save a new document. The data is the first guess. Resolves to the choice of the user. */
export const DOCUMENT_SAVE_AS_MODAL = new GwModalToken<{ collection?: string; id: string }, DocumentRef>(
	'Gw.Modal.DocumentSaveAs',
);

/** The document changed on the server since it was read. Resolves to what the user wants to do about it. */
export const DOCUMENT_CONFLICT_MODAL = new GwModalToken<undefined, 'overwrite' | 'reload'>('Gw.Modal.DocumentConflict');
