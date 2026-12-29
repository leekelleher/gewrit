import type { GwPaletteRow, GwPaletteSourceApi } from '@gewrit/core';
import { report } from './actions.ts';
import { documentRow, sameDocument } from './document-row.ts';
import { listDrafts } from './drafts.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** The first line of a text that says something, without the marks of a Markdown heading or a front matter fence. */
const firstLine = (text: string): string | undefined =>
	text
		.split('\n')
		.map((line) => line.replace(/^[#\s]+/, '').trim())
		.find((line) => line !== '' && line !== '---');

/**
 * The documents with unsaved text, and the new texts, for the command palette. The open document is not listed. The
 * drafts are in the browser, so they are listed also while the storage does not answer.
 */
const source: GwPaletteSourceApi = {
	async rows({ consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const open = documents.state.get();
		const group = '#doc_unsaved_group';
		// A new text that is in the editor has no id to tell it by: it is listed, and choosing it changes nothing.
		const drafts = listDrafts().filter(({ ref }) => !ref || !sameDocument(ref, open));
		// Only for the titles. Without them, a row shows the id. Each collection is listed once, for all its drafts.
		const lists = new Map<string, ReturnType<typeof documents.list>>();
		const listOf = (collection: string) => {
			let list = lists.get(collection);
			if (!list) lists.set(collection, (list = documents.list(collection).catch(() => [])));
			return list;
		};
		const titles = await Promise.all(
			drafts.map(async ({ ref }) => {
				if (!ref) return undefined;
				const list = await listOf(ref.collection);
				return list.find((entry) => entry.id === ref.id)?.title;
			}),
		);
		return drafts.map(({ key, ref, draft }, index): GwPaletteRow => {
			// A draft of a document that is gone is listed too: opening it gives the text back.
			if (ref) return documentRow(ref, titles[index], group);
			return {
				label: firstLine(draft.text) ?? '#doc_new',
				translate: true,
				group,
				icon: 'file',
				run: ({ host, consume }) => {
					try {
						consume(GW_DOCUMENT_CONTEXT).resume(key);
					} catch (error) {
						report(host, error);
					}
				},
			};
		});
	},
};

export default source;
