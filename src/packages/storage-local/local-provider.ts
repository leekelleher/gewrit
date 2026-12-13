import { GW_ANY_VERSION, GwStorageError, isDocumentId } from '@gewrit/core';
import type { GwCollection, GwDocumentSummary, GwStorageProviderApi, GwStorageProviderFactory } from '@gewrit/core';

/**
 * Documents in `localStorage`, one entry per document: `gewrit:local:<collection>/<id>` holds `{ text, version }`.
 * The collections are the same two the mock server has, so that the app behaves the same with or without a server.
 */

const PREFIX = 'gewrit:local:';
const COLLECTIONS: GwCollection[] = [
	{ id: 'blog', label: 'Blog' },
	{ id: 'notes', label: 'Notes' },
];

interface Entry {
	text: string;
	version: number;
}

const key = (collection: string, id: string): string => `${PREFIX}${collection}/${id}`;

function requireCollection(collection: string): void {
	if (!COLLECTIONS.some((c) => c.id === collection)) throw new GwStorageError('not-found', 'Collection not found');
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

const api: GwStorageProviderApi = {
	async collections() {
		return COLLECTIONS.map((c) => ({ ...c }));
	},

	async list(collection) {
		requireCollection(collection);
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
		requireCollection(collection);
		const entry = readEntry(collection, id);
		if (!entry) throw new GwStorageError('not-found', 'Document not found');
		return { id, text: entry.text, version: String(entry.version) };
	},

	async create(collection, id, text) {
		requireCollection(collection);
		if (!isDocumentId(id)) {
			throw new GwStorageError('invalid', 'The id may use letters, digits, dot, underscore and hyphen.');
		}
		if (readEntry(collection, id)) throw new GwStorageError('exists', `Document already exists: ${id}`);
		writeEntry(collection, id, { text, version: 1 });
		return { version: '1' };
	},

	async save(collection, id, text, version) {
		requireCollection(collection);
		const entry = readEntry(collection, id);
		if (!entry) throw new GwStorageError('not-found', 'Document not found');
		if (version !== GW_ANY_VERSION && version !== String(entry.version)) {
			throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
		}
		writeEntry(collection, id, { text, version: entry.version + 1 });
		return { version: String(entry.version + 1) };
	},
};

const create: GwStorageProviderFactory = () => api;

export default create;
