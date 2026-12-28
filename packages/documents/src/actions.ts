import { peek, stay } from '@gewrit/core';
import type { DocumentRef } from './tokens.ts';
import { GwStorageError } from '@gewrit/documents';
import type { GwDocumentManager } from '@gewrit/documents';

/** The text to show for anything that was thrown. */
export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Say what went wrong, and keep saying it until the user closes the message. */
export function report(host: HTMLElement, error: unknown): void {
	if (!(error instanceof GwStorageError)) console.error(error);
	stay(host, { message: messageOf(error), color: 'danger' });
}

/** Say that unsaved text came back. */
export const sayRestored = (host: HTMLElement): void => void peek(host, { message: '#doc_restored' });

/** Open a document in the editor, with its draft. A failure is reported. */
export async function openDocument(
	host: HTMLElement,
	documents: GwDocumentManager,
	{ collection, id }: DocumentRef,
): Promise<void> {
	try {
		if (await documents.open(collection, id)) sayRestored(host);
	} catch (error) {
		report(host, error);
	}
}

/** Put an empty document in the editor. It stays in the collection of the open one, unless that one is fixed. */
export function startNewDocument(documents: GwDocumentManager): void {
	documents.newDocument(documents.view.get()?.suggestId ? undefined : documents.state.get().collection);
	documents.view.get()?.focus();
}
