import {
	confirm,
	GW_DOCUMENT_CONTEXT,
	GW_EDITOR_CONTEXT,
	GW_MODAL_MANAGER_CONTEXT,
	GwStorageError,
	openModal,
	peek,
	select,
	stay,
} from '@gewrit/core';
import type { GwCommandApi, GwCommandContext, GwDocumentManager, GwEditorApi } from '@gewrit/core';
import { messageOf } from './errors.ts';
import { deriveId, newDocumentTemplate, suggestId } from './front-matter.ts';
import type { TextRange } from './front-matter.ts';
import { DOCUMENT_BROWSER_MODAL, DOCUMENT_CONFLICT_MODAL, DOCUMENT_SAVE_AS_MODAL } from './tokens.ts';

/** Say what went wrong, and keep saying it until the user closes the message. */
function report(host: HTMLElement, error: unknown): void {
	if (!(error instanceof GwStorageError)) console.error(error);
	stay(host, { message: messageOf(error), color: 'danger' });
}

/** Can the unsaved changes go? There is nothing to ask when there are none. */
async function discardUnsaved(host: HTMLElement, documents: GwDocumentManager): Promise<boolean> {
	if (!documents.dirty.get()) return true;
	return confirm(host, {
		headline: '#doc_discard_headline',
		message: '#doc_discard_message',
		confirmLabel: '#doc_discard',
		color: 'danger',
	});
}

/** Commands that act on the editor are only enabled while there is one. */
const needsEditor: GwCommandApi['isEnabled'] = ({ consume }) =>
	select(consume(GW_EDITOR_CONTEXT).current, (editor) => editor !== undefined);

/** Open the document drawer, or close it when it is open. A document the user picks replaces the one in the editor. */
export const browse: GwCommandApi = {
	async execute({ host, consume }) {
		const open = consume(GW_MODAL_MANAGER_CONTEXT)
			.entries.get()
			.find((entry) => entry.element.localName === 'gw-document-browser');
		if (open) return open.close();

		const documents = consume(GW_DOCUMENT_CONTEXT);
		const { collection, id } = documents.state.get();
		const picked = await openModal(host, DOCUMENT_BROWSER_MODAL, { collection, id });
		const editor = consume(GW_EDITOR_CONTEXT).current.get();
		if (picked && !(picked.collection === collection && picked.id === id) && (await discardUnsaved(host, documents))) {
			try {
				await documents.open(picked.collection, picked.id);
			} catch (error) {
				report(host, error);
			}
		}
		editor?.focus();
	},
};

/** Start a new document, with front matter for today. */
export const newDocument: GwCommandApi = {
	async execute({ host, consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const editor = consume(GW_EDITOR_CONTEXT).current.get();
		if (!editor || !(await discardUnsaved(host, documents))) return;
		const { text, caret } = newDocumentTemplate(new Date().toLocaleDateString('en-CA'));
		documents.newDocument(documents.state.get().collection, text);
		editor.setSelection(caret, caret);
		editor.focus();
	},
	isEnabled: needsEditor,
};

/** The documents that are being saved. A second Save would start from the same version, and fail. */
const saving = new WeakSet<GwDocumentManager>();

/**
 * Save the document. A new one needs a collection and an id: the front matter gives the id (`date` and `slug`), and
 * when it cannot, the user is asked. A document that changed on the server since it was read asks what to do.
 */
export const save: GwCommandApi = {
	async execute(ctx) {
		const { host, consume } = ctx;
		const editor = consume(GW_EDITOR_CONTEXT).current.get();
		// A dialog that is open has its own Save. Do not stack another one.
		if (!editor || consume(GW_MODAL_MANAGER_CONTEXT).entries.get().length > 0) return;
		const documents = consume(GW_DOCUMENT_CONTEXT);
		if (saving.has(documents)) return;
		const { collection, id } = documents.state.get();

		saving.add(documents);
		try {
			if (id === undefined) {
				if (!(await saveNew(ctx, documents))) return;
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
	},
	isEnabled: needsEditor,
};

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

async function saveNew({ host, consume }: GwCommandContext, documents: GwDocumentManager): Promise<boolean> {
	const editor = consume(GW_EDITOR_CONTEXT).current.get()!;
	const text = editor.getText();
	const derived = deriveId(text);
	const { collection } = documents.state.get();
	let slug = derived?.edit;

	if (derived && collection) {
		writeSlug(editor, slug);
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
	if (picked.id === derived?.id) writeSlug(editor, slug);
	await documents.save(picked);
	return true;
}

/** The slug came from the title: write it into the document, and keep the caret where it was. */
function writeSlug(editor: GwEditorApi, edit: TextRange | undefined): void {
	if (!edit) return;
	const { from, to, insert } = edit;
	const caret = editor.getSelection();
	const shift = (position: number) => (position >= to ? position + insert.length - (to - from) : position);
	editor.setSelection(from, to);
	editor.replaceSelection(insert);
	editor.setSelection(shift(caret.start), shift(caret.end));
}
