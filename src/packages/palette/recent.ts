/** Where the commands that were chosen last are kept, in `localStorage`. */
export const RECENT_KEY = 'gewrit:recent-commands';

/** How many commands are kept. */
export const RECENT_LIMIT = 5;

type RecentStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The aliases of the commands that were chosen last, newest first. Anything that is not stored right is left out. */
export function readRecent(storage: RecentStorage = localStorage): string[] {
	try {
		const stored: unknown = JSON.parse(storage.getItem(RECENT_KEY) ?? '[]');
		return Array.isArray(stored)
			? stored.filter((alias): alias is string => typeof alias === 'string' && alias !== '').slice(0, RECENT_LIMIT)
			: [];
	} catch {
		// Not JSON, or storage that cannot be read.
		return [];
	}
}

/** Put a command first in the list. It is not listed twice, and the oldest ones go. */
export function remember(alias: string, storage: RecentStorage = localStorage): void {
	const others = readRecent(storage).filter((entry) => entry !== alias);
	try {
		storage.setItem(RECENT_KEY, JSON.stringify([alias, ...others].slice(0, RECENT_LIMIT)));
	} catch {
		// The list is a convenience. Storage that is full or blocked is not worth a message.
	}
}
