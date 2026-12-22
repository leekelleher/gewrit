import { applyEdit, confirm, editorCommand, isModalOpen, openModal, openPalette, peek } from '@gewrit/core';
import type { GwCommandApi, GwEditorApi, GwHostContext } from '@gewrit/core';
import { discardUnsaved, report, startNewDocument } from './actions.ts';
import { deriveId, suggestId } from './front-matter.ts';
import { DOCUMENT_CONFLICT_MODAL, DOCUMENT_SAVE_AS_MODAL } from './tokens.ts';
import { GW_DOCUMENT_CONTEXT, GwStorageError } from '@gewrit/documents';
import type { GwDocumentManager } from '@gewrit/documents';

/** Start a new document, with front matter for today. */
export const newDocument = editorCommand(async (editor, { host, consume }) => {
	const documents = consume(GW_DOCUMENT_CONTEXT);
	if (await discardUnsaved(host, documents)) startNewDocument(documents, editor);
});

/** The documents that are being saved. A second Save would start from the same version, and fail. */
const saving = new WeakSet<GwDocumentManager>();

/**
 * Save the document. A new one needs a collection and an id: the front matter gives the id (`date` and `slug`), and
 * when it cannot, the user is asked. A document that changed on the server since it was read asks what to do.
 */
export const save = editorCommand(async (editor, ctx) => {
	const { host, consume } = ctx;
	// A dialog that is open has its own Save. Do not stack another one.
	if (isModalOpen(host)) return;
	const documents = consume(GW_DOCUMENT_CONTEXT);
	if (saving.has(documents)) return;
	const { collection, id } = documents.state.get();

	saving.add(documents);
	try {
		if (id === undefined) {
			if (!(await saveNew(ctx, editor, documents))) return;
		} else if (!documents.dirty.get()) {
			peek(host, { message: '#doc_no_changes' });
			return;
		} else if (!(await saveExisting(host, documents, collection!, id))) {
			return;
		}
		peek(host, { message: '#doc_saved', color: 'positive' });
	} catch (error) {
		report(host, error);
	} finally {
		saving.delete(documents);
	}
});

/** Resolves to false when the user changed their mind, or took the other version. */
async function saveExisting(
	host: HTMLElement,
	documents: GwDocumentManager,
	collection: string,
	id: string,
): Promise<boolean> {
	try {
		await documents.save();
		return true;
	} catch (error) {
		if (!(error instanceof GwStorageError) || error.kind !== 'conflict') throw error;
	}
	const choice = await openModal(host, DOCUMENT_CONFLICT_MODAL);
	if (choice === 'overwrite') {
		await documents.save({ force: true });
		return true;
	}
	if (choice === 'reload') await documents.open(collection, id);
	return false;
}

async function saveNew({ host }: GwHostContext, editor: GwEditorApi, documents: GwDocumentManager): Promise<boolean> {
	const text = editor.getText();
	const derived = deriveId(text);
	const { collection } = documents.state.get();
	let slug = derived?.edit;

	if (derived && collection) {
		if (slug) applyEdit(editor, slug);
		slug = undefined;
		try {
			await documents.save({ id: derived.id });
			return true;
		} catch (error) {
			// The id is taken: the user can choose another.
			if (!(error instanceof GwStorageError && error.kind === 'exists')) throw error;
		}
	}

	const picked = await openModal(host, DOCUMENT_SAVE_AS_MODAL, { collection, id: derived?.id ?? suggestId(text) });
	if (!picked) return false;
	// The slug is only written when the user keeps the id that came from the front matter.
	if (slug && picked.id === derived?.id) applyEdit(editor, slug);
	await documents.save(picked);
	return true;
}

/**
 * Delete the open document, after the user confirms. The editor then holds a new document. A failure is reported, and
 * nothing changes: a conflict is one too, so a document that changed on the server stays. The command is only there
 * while a saved document is open.
 */
export const deleteDocument = editorCommand(async (editor, { host, consume }) => {
	const documents = consume(GW_DOCUMENT_CONTEXT);
	const confirmed = await confirm(host, {
		headline: '#doc_delete_headline',
		message: '#doc_delete_message',
		confirmLabel: '#doc_delete_confirm',
		color: 'danger',
	});
	if (!confirmed) return;
	try {
		await documents.delete();
	} catch (error) {
		report(host, error);
		return;
	}
	startNewDocument(documents, editor);
	peek(host, { message: '#doc_deleted', color: 'positive' });
});

/** Open the palette for the documents: the sources that have no prefix. */
export const openDocument: GwCommandApi = { execute: (ctx) => openPalette(ctx, '') };
