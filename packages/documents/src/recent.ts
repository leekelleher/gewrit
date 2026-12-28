import { recentList } from '@gewrit/core';
import type { DocumentRef } from './tokens.ts';

/** Where the recent documents are kept, in `localStorage`. */
export const RECENT_KEY = 'gewrit:recent-documents';

/** How many documents are kept. */
export const RECENT_LIMIT = 10;

/** The documents that were opened or saved last. */
const recentDocuments = recentList<DocumentRef>(
	RECENT_KEY,
	RECENT_LIMIT,
	(entry): entry is DocumentRef =>
		typeof (entry as DocumentRef)?.collection === 'string' &&
		typeof (entry as DocumentRef).id === 'string' &&
		(entry as DocumentRef).id !== '',
	(a, b) => a.collection === b.collection && a.id === b.id,
);

export const readRecent = recentDocuments.read;
export const remember = recentDocuments.remember;
