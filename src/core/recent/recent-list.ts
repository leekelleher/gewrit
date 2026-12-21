type RecentStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** A short list of the things that were used last, kept in `localStorage`. */
export interface GwRecentList<T> {
	/** The entries, newest first. Anything that is not stored right is left out. */
	read(storage?: RecentStorage): T[];
	/** Put an entry first. It is not listed twice, and the oldest ones go. */
	remember(entry: T, storage?: RecentStorage): void;
}

/**
 * A list of recent entries under `key`, with at most `limit` entries. `isEntry` tells whether a stored value is an
 * entry, and `same` whether two entries are the same one (the default is `===`).
 */
export function recentList<T>(
	key: string,
	limit: number,
	isEntry: (value: unknown) => value is T,
	same: (a: T, b: T) => boolean = (a, b) => a === b,
): GwRecentList<T> {
	const read = (storage: RecentStorage = localStorage): T[] => {
		try {
			const stored: unknown = JSON.parse(storage.getItem(key) ?? '[]');
			return Array.isArray(stored) ? stored.filter(isEntry).slice(0, limit) : [];
		} catch {
			// Not JSON, or storage that cannot be read.
			return [];
		}
	};
	return {
		read,
		remember(entry, storage = localStorage) {
			const others = read(storage).filter((other) => !same(other, entry));
			try {
				storage.setItem(key, JSON.stringify([entry, ...others].slice(0, limit)));
			} catch {
				// The list is a convenience. Storage that is full or blocked is not worth a message.
			}
		},
	};
}

/**
 * The items with the recent ones first, in the order of `recent` (newest first). `matches` says whether an item is
 * a recent entry. The others keep their order. It does not change `items`.
 */
export function rankByRecent<T, R>(
	items: readonly T[],
	recent: readonly R[],
	matches: (item: T, entry: R) => boolean,
): T[] {
	const rank = (item: T): number => {
		const index = recent.findIndex((entry) => matches(item, entry));
		return index === -1 ? recent.length : index;
	};
	// The sort is stable: items that are not recent keep their order.
	return [...items].sort((a, b) => rank(a) - rank(b));
}
