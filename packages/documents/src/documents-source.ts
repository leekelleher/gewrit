import { rankByRecent } from '@gewrit/core';
import type { GwPaletteSourceApi } from '@gewrit/core';
import { messageOf, report } from './actions.ts';
import { documentRow, sameDocument } from './document-row.ts';
import { listDrafts } from './drafts.ts';
import { readRecent } from './recent.ts';
import { GW_DOCUMENT_CONTEXT, GwStorageError } from '@gewrit/documents';

/**
 * Every document of every collection, for the command palette. The ones opened or saved last come first, and then the
 * others in the order the collections give them. The open one is not among the first, and the ones with unsaved text
 * are listed by `unsaved-source.ts`. The row shows the title, and where it is.
 */
const source: GwPaletteSourceApi = {
	async rows({ host, consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const collections = await documents.collections();
		const answers = await Promise.allSettled(
			collections.map(async ({ id: collection }) =>
				(await documents.list(collection)).map(({ id, title }) => ({ ref: { collection, id }, title })),
			),
		);
		// One collection that fails does not hide the others. When all fail, the palette says so.
		const failed = answers.flatMap((answer, index) =>
			answer.status === 'rejected' ? [{ id: collections[index]!.id, error: answer.reason as unknown }] : [],
		);
		if (failed.length && failed.length === answers.length) throw failed[0]!.error;
		for (const { id, error } of failed) report(host, new GwStorageError('failed', `${id}: ${messageOf(error)}`));
		const all = answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
		const open = documents.state.get();
		// The ones with unsaved text are listed by `unsaved-source.ts`.
		const drafts = listDrafts().filter(({ ref }) => !ref || !sameDocument(ref, open));
		// A document that is gone, or in a collection that is not listed any more, is not in `all`, so it drops out.
		const recent = readRecent().filter((ref) => !sameDocument(ref, open));
		const rest = all.filter(({ ref }) => !drafts.some((entry) => entry.ref && sameDocument(entry.ref, ref)));
		return [
			...rankByRecent(rest, recent, ({ ref }, entry) => sameDocument(entry, ref)).map(({ ref, title }) =>
				documentRow(ref, title),
			),
		];
	},
};

export default source;
