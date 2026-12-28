import { GwModalToken } from '@gewrit/core';

/** A document in a collection. */
export interface DocumentRef {
	collection: string;
	id: string;
}

/** What the "Save as" dialog starts with. `taken` says that there is a document with this id already. */
export interface SaveAsData {
	collection?: string;
	id: string;
	taken?: boolean;
	/** The collection cannot be chosen: the view of the document has decided it. */
	fixed?: boolean;
}

/** Asks where to save a new document. Resolves to the choice of the user. */
export const DOCUMENT_SAVE_AS_MODAL = new GwModalToken<SaveAsData, DocumentRef>('Gw.Modal.DocumentSaveAs');

/** The document changed on the server since it was read. Resolves to what the user wants to do about it. */
export const DOCUMENT_CONFLICT_MODAL = new GwModalToken<undefined, 'overwrite' | 'reload'>('Gw.Modal.DocumentConflict');
