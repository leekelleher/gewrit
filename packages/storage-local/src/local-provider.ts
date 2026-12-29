import { GW_SETTINGS_CONTEXT } from '@gewrit/core';
import { GW_ANY_VERSION, GwStorageError, isDocumentId } from '@gewrit/documents';
import type {
	GwCollection,
	GwDocumentSummary,
	GwStorageProviderApi,
	GwStorageProviderFactory,
} from '@gewrit/documents';

/**
 * Documents in IndexedDB: the database `gewrit` has one object store, where `[collection, id]` holds
 * `{ text, version }`. The site names the collections with the `storage-local.collections` setting.
 */

const DATABASE = 'gewrit';
const STORE = 'documents';
const DEFAULT_COLLECTION = 'notes';

interface Entry {
	text: string;
	version: number;
}

/** The collections of the setting: ids separated by commas. An id that cannot be in a URL is dropped. */
function parseCollections(value: string): GwCollection[] {
	const ids = new Set<string>();
	for (const part of value.split(',')) {
		const id = part.trim();
		if (!id) continue;
		if (isDocumentId(id)) ids.add(id);
		else console.warn(`storage-local: the collection id "${id}" is not valid, and is ignored.`);
	}
	if (ids.size === 0) ids.add(DEFAULT_COLLECTION);
	return [...ids].map((id) => ({ id, label: id }));
}

/** The provider fails with not-found for a collection the site did not name. */
function requireCollection(collections: GwCollection[], collection: string): void {
	if (!collections.some((c) => c.id === collection)) throw new GwStorageError('not-found', 'Collection not found');
}

const result = <T>(request: IDBRequest<T>): Promise<T> =>
	new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

function openDatabase(): Promise<IDBDatabase> {
	const request = indexedDB.open(DATABASE, 1);
	request.onupgradeneeded = () => request.result.createObjectStore(STORE);
	return result(request);
}

/**
 * Run `work` in one transaction, and resolve when it is committed. In a `readwrite` one, no other tab can write between
 * what `work` reads and what it writes. It may only await requests of the store: anything else ends the transaction.
 * Each call has its own connection, so none is left behind when the user clears the site data.
 */
async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => Promise<T>): Promise<T> {
	try {
		const database = await openDatabase();
		try {
			const transaction = database.transaction(STORE, mode);
			const committed = new Promise<void>((resolve, reject) => {
				transaction.oncomplete = () => resolve();
				transaction.onabort = () => reject(transaction.error);
			});
			// When `work` fails, nobody waits for the commit.
			committed.catch(() => {});
			const value = await work(transaction.objectStore(STORE));
			await committed;
			return value;
		} finally {
			database.close();
		}
	} catch (cause) {
		if (cause instanceof GwStorageError) throw cause;
		const full = (cause as DOMException | null)?.name === 'QuotaExceededError';
		const message = full ? 'The browser storage is full.' : 'The browser storage does not work.';
		throw new GwStorageError('failed', message, { cause });
	}
}

const readEntry = (store: IDBObjectStore, collection: string, id: string): Promise<Entry | undefined> =>
	result(store.get([collection, id]) as IDBRequest<Entry | undefined>);

/** The entry of a document that must be there, at the version that the caller read. */
async function requireEntry(store: IDBObjectStore, collection: string, id: string, version: string): Promise<Entry> {
	const entry = await readEntry(store, collection, id);
	if (!entry) throw new GwStorageError('not-found', 'Document not found');
	if (version !== GW_ANY_VERSION && version !== String(entry.version)) {
		throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
	}
	return entry;
}

const api = (collections: GwCollection[]): GwStorageProviderApi => ({
	async collections() {
		return collections.map((c) => ({ ...c }));
	},

	async list(collection) {
		requireCollection(collections, collection);
		// Strings sort before arrays, so these are all the keys that start with the collection.
		const range = IDBKeyRange.bound([collection], [collection, []]);
		const keys = await withStore('readonly', (store) => result(store.getAllKeys(range)));
		const summaries: GwDocumentSummary[] = (keys as [string, string][]).map(([, id]) => ({ id }));
		return summaries.sort((a, b) => b.id.localeCompare(a.id));
	},

	async read(collection, id) {
		requireCollection(collections, collection);
		const entry = await withStore('readonly', (store) => requireEntry(store, collection, id, GW_ANY_VERSION));
		return { id, text: entry.text, version: String(entry.version) };
	},

	async create(collection, id, text) {
		requireCollection(collections, collection);
		if (!isDocumentId(id)) {
			throw new GwStorageError('invalid', 'The id may use letters, digits, dot, underscore and hyphen.');
		}
		// The time, not 1: a stale tab must not match a document that was deleted and then made again.
		const version = Date.now();
		await withStore('readwrite', async (store) => {
			if (await readEntry(store, collection, id)) {
				throw new GwStorageError('exists', `Document already exists: ${id}`);
			}
			await result(store.put({ text, version }, [collection, id]));
		});
		return { version: String(version) };
	},

	async save(collection, id, text, version) {
		requireCollection(collections, collection);
		return withStore('readwrite', async (store) => {
			const next = (await requireEntry(store, collection, id, version)).version + 1;
			await result(store.put({ text, version: next }, [collection, id]));
			return { version: String(next) };
		});
	},

	async delete(collection, id, version) {
		requireCollection(collections, collection);
		await withStore('readwrite', async (store) => {
			await requireEntry(store, collection, id, version);
			await result(store.delete([collection, id]));
		});
	},
});

const create: GwStorageProviderFactory = (ctx) =>
	api(parseCollections(String(ctx.consume(GW_SETTINGS_CONTEXT).get('storage-local.collections'))));

export default create;
