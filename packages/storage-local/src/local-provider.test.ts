import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensions } from './extension.ts';
import { settingsContext } from '@gewrit/test-utils';
import create from './local-provider.ts';
import { GW_ANY_VERSION } from '@gewrit/documents';

const COLLECTIONS = 'storage-local.collections';
const providerWith = (value?: string) =>
	create(settingsContext(extensions, value === undefined ? {} : { [COLLECTIONS]: value }));
const api = providerWith('blog, notes');

const deleteDatabase = () =>
	new Promise((resolve, reject) => {
		const request = indexedDB.deleteDatabase('gewrit');
		request.onsuccess = resolve;
		request.onerror = () => reject(request.error);
	});

beforeEach(async () => {
	await deleteDatabase();
	// A new document takes the time as its first version.
	vi.spyOn(Date, 'now').mockReturnValue(1);
});
afterEach(async () => {
	vi.restoreAllMocks();
	await deleteDatabase();
});

describe('storage-local', () => {
	it('is a storage provider with the default weight, and a site setting for its collections', () => {
		expect(extensions).toHaveLength(2);
		expect(extensions[0]).toMatchObject({ type: 'storageProvider', alias: 'Gw.StorageProvider.Local' });
		expect(extensions[0]!.weight).toBeUndefined();
		expect(extensions[1]).toMatchObject({
			type: 'setting',
			meta: { key: COLLECTIONS, valueType: 'string', default: 'notes', scope: 'site' },
		});
	});

	it('has the collections of the setting, labelled with their ids', async () => {
		expect(await api.collections()).toEqual([
			{ id: 'blog', label: 'blog' },
			{ id: 'notes', label: 'notes' },
		]);
	});

	it('has only the notes collection by default', async () => {
		expect(await providerWith().collections()).toEqual([{ id: 'notes', label: 'notes' }]);
		await expect(providerWith().list('blog')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('trims the ids, and drops empty and repeated ones', async () => {
		expect(await providerWith(' b ,, a,b , ').collections()).toEqual([
			{ id: 'b', label: 'b' },
			{ id: 'a', label: 'a' },
		]);
	});

	it('drops an id that cannot be in a URL, with a warning', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await providerWith('blog, my/bad, ..').collections()).toEqual([{ id: 'blog', label: 'blog' }]);
		expect(warn).toHaveBeenCalledTimes(2);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('my/bad'));
	});

	it('falls back to notes when no id is left', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await providerWith(' , ').collections()).toEqual([{ id: 'notes', label: 'notes' }]);
		expect(await providerWith('a/b').collections()).toEqual([{ id: 'notes', label: 'notes' }]);
	});

	it('lets two providers have different collections', async () => {
		const other = providerWith('x');
		await other.create('x', 'doc', 'In x');
		expect((await other.list('x')).map((d) => d.id)).toEqual(['doc']);
		await expect(api.list('x')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('creates and reads a document', async () => {
		expect(await api.create('notes', 'idea', 'An idea')).toEqual({ version: '1' });
		expect(await api.read('notes', 'idea')).toEqual({ id: 'idea', text: 'An idea', version: '1' });
	});

	it('lists the ids of the documents of a collection, newest first', async () => {
		await api.create('blog', '2025-01-15-b', '---\ntitle: "Second"\n---\n');
		await api.create('blog', '2026-09-02-a', 'Some text');
		await api.create('blog', 'plain', '');
		await api.create('notes', 'other-collection', 'Not in blog');
		expect(await api.list('blog')).toEqual([{ id: 'plain' }, { id: '2026-09-02-a' }, { id: '2025-01-15-b' }]);
	});

	it('lists only the collection, not one whose name starts with the same letters', async () => {
		const both = providerWith('blog, blog2, blo');
		await both.create('blog', 'mine', '');
		await both.create('blog2', 'after', '');
		await both.create('blo', 'before', '');
		expect(await both.list('blog')).toEqual([{ id: 'mine' }]);
	});

	it('saves a document with its version, and the version moves on', async () => {
		await api.create('notes', 'idea', 'v1 text');
		expect(await api.save('notes', 'idea', 'v2 text', '1')).toEqual({ version: '2' });
		expect(await api.read('notes', 'idea')).toMatchObject({ text: 'v2 text', version: '2' });
	});

	it('rejects a save of a stale version with a conflict, and writes nothing', async () => {
		await api.create('notes', 'idea', 'v1 text');
		await api.save('notes', 'idea', 'v2 text', '1');
		await expect(api.save('notes', 'idea', 'stale', '1')).rejects.toMatchObject({ kind: 'conflict' });
		expect((await api.read('notes', 'idea')).text).toBe('v2 text');
	});

	it('overwrites with any version', async () => {
		await api.create('notes', 'idea', 'v1 text');
		await api.save('notes', 'idea', 'v2 text', '1');
		expect(await api.save('notes', 'idea', 'forced', GW_ANY_VERSION)).toEqual({ version: '3' });
	});

	it('does not give a document that was created again an old version', async () => {
		const { version } = await api.create('notes', 'idea', 'First');
		await api.delete('notes', 'idea', version);
		vi.mocked(Date.now).mockReturnValue(2000);
		await api.create('notes', 'idea', 'Another');
		await expect(api.save('notes', 'idea', 'stale', version)).rejects.toMatchObject({ kind: 'conflict' });
	});

	it('rejects a create of an id that exists, and keeps the document', async () => {
		await api.create('notes', 'idea', 'First');
		await expect(api.create('notes', 'idea', 'Second')).rejects.toMatchObject({ kind: 'exists' });
		expect((await api.read('notes', 'idea')).text).toBe('First');
	});

	it('rejects a bad id', async () => {
		for (const id of ['', '../x', '.hidden', 'a b', 'a/b']) {
			await expect(api.create('notes', id, 'x')).rejects.toMatchObject({ kind: 'invalid' });
		}
	});

	it('rejects a collection or a document that is not there', async () => {
		await expect(api.list('nope')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.read('nope', 'a')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.create('nope', 'a', 'x')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.save('nope', 'a', 'x', '1')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.read('notes', 'nope')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.save('notes', 'nope', 'x', '1')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.delete('nope', 'a', '1')).rejects.toMatchObject({ kind: 'not-found' });
		await expect(api.delete('notes', 'nope', '1')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('deletes a document with its version, and only that one', async () => {
		const { version } = await api.create('notes', 'idea', 'First');
		await api.create('notes', 'other', 'Second');
		await api.delete('notes', 'idea', version);
		await expect(api.read('notes', 'idea')).rejects.toMatchObject({ kind: 'not-found' });
		expect((await api.list('notes')).map(({ id }) => id)).toEqual(['other']);
	});

	it('rejects a delete of a stale version with a conflict, and keeps the document', async () => {
		await api.create('notes', 'idea', 'First');
		await api.save('notes', 'idea', 'Second', '1');
		await expect(api.delete('notes', 'idea', '1')).rejects.toMatchObject({ kind: 'conflict' });
		expect((await api.read('notes', 'idea')).text).toBe('Second');
	});

	it('deletes with any version', async () => {
		await api.create('notes', 'idea', 'First');
		await api.save('notes', 'idea', 'Second', '1');
		await api.delete('notes', 'idea', GW_ANY_VERSION);
		await expect(api.read('notes', 'idea')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('lets only one of two saves of the same version through', async () => {
		await api.create('notes', 'idea', 'First');
		const results = await Promise.allSettled([
			api.save('notes', 'idea', 'A', '1'),
			providerWith('notes').save('notes', 'idea', 'B', '1'),
		]);
		expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
		expect(results.find((result) => result.status === 'rejected')).toMatchObject({ reason: { kind: 'conflict' } });
		expect((await api.read('notes', 'idea')).version).toBe('2');
	});

	it('lets only one of two creates of the same id through', async () => {
		const results = await Promise.allSettled([api.create('notes', 'idea', 'A'), api.create('notes', 'idea', 'B')]);
		expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
		expect(results.find((result) => result.status === 'rejected')).toMatchObject({ reason: { kind: 'exists' } });
	});

	it('rejects when the browser storage is full', async () => {
		vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
			throw new DOMException('Full', 'QuotaExceededError');
		});
		await expect(api.create('notes', 'idea', 'x')).rejects.toMatchObject({
			kind: 'failed',
			message: 'The browser storage is full.',
		});
	});

	it('rejects a write that does not commit', async () => {
		const put = IDBObjectStore.prototype.put;
		vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
			const request = put.call(this, value, key);
			request.addEventListener('success', () => this.transaction.abort());
			return request;
		});
		await expect(api.create('notes', 'idea', 'x')).rejects.toMatchObject({ kind: 'failed' });
	});

	it('rejects when the database cannot be opened', async () => {
		// A database of a later version: an open of an earlier one fails.
		await new Promise<void>((resolve) => {
			const request = indexedDB.open('gewrit', 99);
			request.onsuccess = () => {
				request.result.close();
				resolve();
			};
		});
		await expect(api.list('notes')).rejects.toMatchObject({
			kind: 'failed',
			message: 'The browser storage does not work.',
		});
	});
});
