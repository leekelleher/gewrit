import { GW_SETTINGS_CONTEXT } from '@gewrit/core';
import { GW_ANY_VERSION, GwStorageError, isDocumentId } from '@gewrit/documents';
import type {
	GwCollection,
	GwDocumentSummary,
	GwStorageProviderApi,
	GwStorageProviderFactory,
} from '@gewrit/documents';

/**
 * Documents in `localStorage`, one entry per document: `gewrit:local:<collection>/<id>` holds `{ text, version }`.
 * The site names the collections with the `storage-local.collections` setting.
 */

const PREFIX = 'gewrit:local:';
const DEFAULT_COLLECTION = 'notes';

interface Entry {
	text: string;
	version: number;
}

const key = (collection: string, id: string): string => `${PREFIX}${collection}/${id}`;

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

/** The entry of a document. Whatever is in the browser storage may not be ours: it is checked. */
function readEntry(collection: string, id: string): Entry | undefined {
	const raw = localStorage.getItem(key(collection, id));
	if (raw === null) return undefined;
	let entry: Partial<Entry> | null;
	try {
		entry = JSON.parse(raw) as Partial<Entry> | null;
	} catch {
		entry = null;
	}
	if (typeof entry?.text !== 'string' || typeof entry.version !== 'number') {
		throw new GwStorageError('failed', `The stored document is damaged: ${id}`);
	}
	return entry as Entry;
}

function writeEntry(collection: string, id: string, entry: Entry): void {
	try {
		localStorage.setItem(key(collection, id), JSON.stringify(entry));
	} catch (cause) {
		throw new GwStorageError('failed', 'The browser storage is full.', { cause });
	}
}

/** A field of the front matter at the start of the text. */
function field(text: string, name: string): string {
	const block = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text)?.[1] ?? '';
	return block.match(new RegExp(`^${name}:[ \\t]*(.*?)[ \\t]*$`, 'm'))?.[1]?.replace(/^["']|["']$/g, '') ?? '';
}

function summarise(id: string, text: string): GwDocumentSummary {
	const date = id.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? field(text, 'date').match(/^\d{4}-\d{2}-\d{2}/)?.[0];
	return { id, title: field(text, 'title'), ...(date ? { date } : {}) };
}

const api = (collections: GwCollection[]): GwStorageProviderApi => ({
	async collections() {
		return collections.map((c) => ({ ...c }));
	},

	async list(collection) {
		requireCollection(collections, collection);
		const prefix = key(collection, '');
		const summaries: GwDocumentSummary[] = [];
		for (let index = 0; index < localStorage.length; index++) {
			const name = localStorage.key(index);
			if (!name?.startsWith(prefix)) continue;
			const id = name.slice(prefix.length);
			try {
				summaries.push(summarise(id, (readEntry(collection, id) as Entry).text));
			} catch {
				// A damaged entry is not a document. The others are still there.
			}
		}
		return summaries.sort((a, b) => b.id.localeCompare(a.id));
	},

	async read(collection, id) {
		requireCollection(collections, collection);
		const entry = readEntry(collection, id);
		if (!entry) throw new GwStorageError('not-found', 'Document not found');
		return { id, text: entry.text, version: String(entry.version) };
	},

	async create(collection, id, text) {
		requireCollection(collections, collection);
		if (!isDocumentId(id)) {
			throw new GwStorageError('invalid', 'The id may use letters, digits, dot, underscore and hyphen.');
		}
		if (readEntry(collection, id)) throw new GwStorageError('exists', `Document already exists: ${id}`);
		writeEntry(collection, id, { text, version: 1 });
		return { version: '1' };
	},

	async save(collection, id, text, version) {
		requireCollection(collections, collection);
		const entry = readEntry(collection, id);
		if (!entry) throw new GwStorageError('not-found', 'Document not found');
		if (version !== GW_ANY_VERSION && version !== String(entry.version)) {
			throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
		}
		writeEntry(collection, id, { text, version: entry.version + 1 });
		return { version: String(entry.version + 1) };
	},

	async delete(collection, id, version) {
		requireCollection(collections, collection);
		const entry = readEntry(collection, id);
		if (!entry) throw new GwStorageError('not-found', 'Document not found');
		if (version !== GW_ANY_VERSION && version !== String(entry.version)) {
			throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
		}
		localStorage.removeItem(key(collection, id));
	},
});

const create: GwStorageProviderFactory = (ctx) =>
	api(parseCollections(String(ctx.consume(GW_SETTINGS_CONTEXT).get('storage-local.collections'))));

export default create;
