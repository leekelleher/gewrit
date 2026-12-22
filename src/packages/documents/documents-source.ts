import { rankByRecent } from '@gewrit/core';
import type { GwPaletteRow, GwPaletteSourceApi } from '@gewrit/core';
import { documentRow, sameDocument } from './document-row.ts';
import { listDrafts } from './drafts.ts';
import { readRecent } from './recent.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** The first line of a text that says something, without the marks of a Markdown heading. */
const firstLine = (text: string): string | undefined =>
	text
		.split('\n')
		.map((line) => line.replace(/^[#\s]+/, '').trim())
		.find((line) => line !== '');

/**
 * Every document of every collection, for the command palette. First, as a group, the ones with unsaved text, and the
 * new texts. Then the ones opened or saved last, and then the others in the order the collections give them. The open
 * one is not in the first two. The row shows the title, and where it is.
 */
const source: GwPaletteSourceApi = {
	async rows({ consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const collections = await documents.collections();
		const all = (
			await Promise.all(
				collections.map(async ({ id: collection }) =>
					(await documents.list(collection)).map(({ id, title }) => ({ ref: { collection, id }, title })),
				),
			)
		).flat();
		const open = documents.state.get();
		// A new text that is in the editor has no id to tell it by: it is listed, and choosing it changes nothing.
		const drafts = listDrafts().filter(({ ref }) => !ref || !sameDocument(ref, open));
		const group = '#doc_unsaved_group';
		const unsaved = drafts.map(({ key, ref, draft }): GwPaletteRow => {
			if (!ref) {
				return {
					label: firstLine(draft.text) ?? '#doc_new',
					translate: true,
					group,
					icon: 'file',
					run: ({ consume }) => void consume(GW_DOCUMENT_CONTEXT).resume(key),
				};
			}
			// A draft of a document that is gone is listed too: opening it gives the text back.
			return documentRow(ref, all.find((entry) => sameDocument(entry.ref, ref))?.title, group);
		});
		// A document that is gone, or in a collection that is not listed any more, is not in `all`, so it drops out.
		const recent = readRecent().filter((ref) => !sameDocument(ref, open));
		const rest = all.filter(({ ref }) => !drafts.some((entry) => entry.ref && sameDocument(entry.ref, ref)));
		return [
			...unsaved,
			...rankByRecent(rest, recent, ({ ref }, entry) => sameDocument(entry, ref)).map(({ ref, title }) =>
				documentRow(ref, title),
			),
		];
	},
};

export default source;
