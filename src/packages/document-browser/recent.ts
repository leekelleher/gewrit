import type { DocumentRef } from './tokens.ts';

/** Where the recent documents are kept, in `localStorage`. */
export const RECENT_KEY = 'gewrit:recent-documents';

/** How many documents are kept. */
export const RECENT_LIMIT = 10;

type RecentStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The documents that were opened or saved last, newest first. Anything that is not stored right is left out. */
export function readRecent(storage: RecentStorage = localStorage): DocumentRef[] {
	try {
		const stored: unknown = JSON.parse(storage.getItem(RECENT_KEY) ?? '[]');
		if (!Array.isArray(stored)) return [];
		return stored
			.filter(
				(entry): entry is DocumentRef =>
					typeof entry?.collection === 'string' && typeof entry.id === 'string' && entry.id !== '',
			)
			.slice(0, RECENT_LIMIT);
	} catch {
		// Not JSON, or storage that cannot be read.
		return [];
	}
}

/** Put a document first in the list. It is not listed twice, and the oldest ones go. */
export function remember(ref: DocumentRef, storage: RecentStorage = localStorage): void {
	const others = readRecent(storage).filter((entry) => entry.collection !== ref.collection || entry.id !== ref.id);
	try {
		storage.setItem(RECENT_KEY, JSON.stringify([ref, ...others].slice(0, RECENT_LIMIT)));
	} catch {
		// The list is a convenience. Storage that is full or blocked is not worth a message.
	}
}
