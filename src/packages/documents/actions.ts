import { confirm, stay } from '@gewrit/core';
import type { GwEditorApi } from '@gewrit/core';
import { newDocumentTemplate } from './front-matter.ts';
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

/** Can the unsaved changes go? There is nothing to ask when there are none. */
export async function discardUnsaved(host: HTMLElement, documents: GwDocumentManager): Promise<boolean> {
	if (!documents.dirty.get()) return true;
	return confirm(host, {
		headline: '#doc_discard_headline',
		message: '#doc_discard_message',
		confirmLabel: '#doc_discard',
		color: 'danger',
	});
}

/** Open a document in the editor. Unsaved changes are asked about first. A failure is reported. */
export async function openDocument(
	host: HTMLElement,
	documents: GwDocumentManager,
	{ collection, id }: DocumentRef,
): Promise<void> {
	if (!(await discardUnsaved(host, documents))) return;
	try {
		await documents.open(collection, id);
	} catch (error) {
		report(host, error);
	}
}

/** Put a new document in the editor, with front matter for today. It stays in the collection of the open one. */
export function startNewDocument(documents: GwDocumentManager, editor: GwEditorApi): void {
	const { text, caret } = newDocumentTemplate(new Date().toLocaleDateString('en-CA'));
	documents.newDocument(documents.state.get().collection, text);
	editor.setSelection(caret, caret);
	editor.focus();
}
