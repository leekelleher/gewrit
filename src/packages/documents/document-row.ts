import type { GwPaletteRow } from '@gewrit/core';
import { openDocument } from './actions.ts';
import type { DocumentRef } from './tokens.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

export const sameDocument = (a: DocumentRef, b: Partial<DocumentRef>): boolean =>
	a.collection === b.collection && a.id === b.id;

/** A palette row for a document: its title (or id), where it is, and a click that opens it. */
export const documentRow = (ref: DocumentRef, title: string | undefined, group?: string): GwPaletteRow => ({
	label: title || ref.id,
	detail: `${ref.collection}/${ref.id}`,
	icon: 'file',
	group,
	translate: group !== undefined,
	run: (ctx) => openDocument(ctx.host, ctx.consume(GW_DOCUMENT_CONTEXT), ref),
});
