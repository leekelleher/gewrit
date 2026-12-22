import type { GwPaletteRow, GwPaletteSourceApi } from '@gewrit/core';
import { documentRow, sameDocument } from './document-row.ts';
import { readRecent } from './recent.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/**
 * The documents that were opened or saved last, newest first, for the commands list of the command palette. The open
 * one is left out, and so is a document that is gone. It asks for the titles of the collections that have a recent one.
 */
const source: GwPaletteSourceApi = {
	async rows({ consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const open = documents.state.get();
		const recent = readRecent().filter((ref) => !sameDocument(ref, open));
		// A collection that is not listed any more cannot be asked: its documents drop out.
		const listed = new Set((await documents.collections()).map(({ id }) => id));
		const collections = [...new Set(recent.map(({ collection }) => collection))].filter((id) => listed.has(id));
		const known = new Map(
			await Promise.all(collections.map(async (collection) => [collection, await documents.list(collection)] as const)),
		);

		return recent.flatMap((ref): GwPaletteRow[] => {
			const found = known.get(ref.collection)?.find(({ id }) => id === ref.id);
			return found ? [documentRow(ref, found.title, '#doc_recent')] : [];
		});
	},
};

export default source;
