import { rankByRecent } from '@gewrit/core';
import type { GwPaletteSourceApi } from '@gewrit/core';
import { documentRow, sameDocument } from './document-row.ts';
import { readRecent } from './recent.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/**
 * Every document of every collection, for the command palette. The ones opened or saved last come first (not the
 * open one), then the others in the order the collections give them. The row shows the title, and where it is.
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

		// A document that is gone, or in a collection that is not listed any more, is not in `all`, so it drops out.
		const open = documents.state.get();
		const recent = readRecent().filter((ref) => !sameDocument(ref, open));
		return rankByRecent(all, recent, ({ ref }, entry) => sameDocument(entry, ref)).map(({ ref, title }) =>
			documentRow(ref, title),
		);
	},
};

export default source;
