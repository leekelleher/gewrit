import { confirm, isModalOpen, openModal, openPalette, peek, select } from '@gewrit/core';
import type { GwCommandApi, GwHostArgs } from '@gewrit/core';
import { report, startNewDocument } from './actions.ts';
import { DOCUMENT_CONFLICT_MODAL, DOCUMENT_SAVE_AS_MODAL } from './tokens.ts';
import type { SaveAsData } from './tokens.ts';
import { GW_DOCUMENT_CONTEXT, GwStorageError } from '@gewrit/documents';
import type { GwDocumentManager } from '@gewrit/documents';

/**
 * A command that works on the open document. It is enabled while something shows the document: an editor, or a view
 * without a focused input. `textInputCommand` would not do: it needs the input.
 */
function documentCommand(run: (documents: GwDocumentManager, ctx: GwHostArgs) => void | Promise<void>): GwCommandApi {
	return {
		execute(ctx) {
			const documents = ctx.consume(GW_DOCUMENT_CONTEXT);
			return documents.view.get() ? run(documents, ctx) : undefined;
		},
		isEnabled: ({ consume }) => select(consume(GW_DOCUMENT_CONTEXT).view, (view) => view !== undefined),
	};
}

/** Start an empty document. What was not saved stays as a draft. */
export const newDocument = documentCommand((documents, { host }) => {
	try {
		startNewDocument(documents);
	} catch (error) {
		report(host, error);
	}
});

/** Go back to the saved text, after the user confirms: the changes are then gone for good. */
export const discard = documentCommand(async (documents, { host }) => {
	const asked = documents.key;
	const confirmed = await confirm(host, {
		headline: '#doc_discard_headline',
		message: '#doc_discard_message',
		confirmLabel: '#doc_discard',
		color: 'danger',
	});
	// Back, or another tab, can change what is open while the question is there.
	if (!confirmed || documents.key !== asked) return;
	try {
		await documents.discard();
	} catch (error) {
		report(host, error);
	}
	documents.view.get()?.focus();
});

/** The documents that are being saved. A second Save would start from the same version, and fail. */
const saving = new WeakSet<GwDocumentManager>();

/**
 * Save the document. For a new one, the user is asked for a collection and a filename. A document that changed on the
 * server since it was read asks what to do.
 */
export const save = documentCommand(async (documents, { host }) => {
	// A dialog that is open has its own Save. Do not stack another one.
	if (isModalOpen(host)) return;
	if (saving.has(documents)) return void peek(host, { message: '#doc_saving' });
	const { id } = documents.state.get();

	saving.add(documents);
	try {
		if (id === undefined) {
			if (!(await saveNew(host, documents))) return;
		} else if (!documents.dirty.get()) {
			peek(host, { message: '#doc_no_changes' });
			return;
		} else if (!(await saveExisting(host, documents))) {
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
async function saveExisting(host: HTMLElement, documents: GwDocumentManager): Promise<boolean> {
	try {
		await documents.save();
		return true;
	} catch (error) {
		if (!(error instanceof GwStorageError) || error.kind !== 'conflict') throw error;
	}
	const asked = documents.key;
	const choice = await openModal(host, DOCUMENT_CONFLICT_MODAL);
	if (documents.key !== asked) return false;
	if (choice === 'overwrite') {
		await documents.save({ force: true });
		return true;
	}
	if (choice === 'reload') await documents.discard();
	return false;
}

/** Ask for a filename until the document is saved. Resolves to false when the user changed their mind. */
async function saveNew(host: HTMLElement, documents: GwDocumentManager): Promise<boolean> {
	const view = documents.view.get()!;
	let data: SaveAsData = {
		collection: documents.state.get().collection,
		id: view.suggestId?.() ?? '',
		...(view.suggestId ? { fixed: true } : {}),
	};
	const asked = documents.key;
	for (;;) {
		const picked = await openModal(host, DOCUMENT_SAVE_AS_MODAL, data);
		if (!picked || documents.key !== asked) return false;
		try {
			await documents.save(picked);
			return true;
		} catch (error) {
			// The filename is taken: the user can choose another.
			if (!(error instanceof GwStorageError && error.kind === 'exists')) throw error;
			data = { ...data, ...picked, taken: true };
		}
	}
}

/**
 * Delete the open document, after the user confirms. The editor then holds a new document. A failure is reported, and
 * nothing changes: a conflict is one too, so a document that changed on the server stays. The command is only there
 * while a saved document is open.
 */
export const deleteDocument = documentCommand(async (documents, { host }) => {
	const asked = documents.key;
	const confirmed = await confirm(host, {
		headline: '#doc_delete_headline',
		message: '#doc_delete_message',
		confirmLabel: '#doc_delete_confirm',
		color: 'danger',
	});
	// Back, or another tab, can change what is open while the question is there.
	if (!confirmed || documents.key !== asked) return;
	try {
		await documents.delete();
	} catch (error) {
		report(host, error);
		return;
	}
	// Something else can have been opened or typed while the storage deleted. It stays.
	if (documents.state.get().id === undefined && !documents.dirty.get()) startNewDocument(documents);
	peek(host, { message: '#doc_deleted', color: 'positive' });
});

/** Open the palette for the documents: the sources that have no prefix. */
export const openDocument: GwCommandApi = { execute: (ctx) => openPalette(ctx, '') };
