import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensions } from './index.ts';
import { settingsContext } from '../test-utils.ts';
import create from './local-provider.ts';
import { GW_ANY_VERSION } from '@gewrit/documents';

const COLLECTIONS = 'storage-local.collections';
const providerWith = (value?: string) =>
	create(settingsContext(extensions, value === undefined ? {} : { [COLLECTIONS]: value }));
const api = providerWith('blog, notes');

beforeEach(() => localStorage.clear());
afterEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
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

	it('keeps each document under its own key', async () => {
		await api.create('notes', 'idea', 'An idea');
		expect(localStorage.getItem('gewrit:local:notes/idea')).toBe('{"text":"An idea","version":1}');
	});

	it('lists the documents of a collection, newest first, with titles and dates', async () => {
		expect(await api.list('blog')).toEqual([]);
		await api.create('blog', '2025-01-15-b', '---\ntitle: "Second"\ndate: 2025-01-15\n---\n');
		await api.create('blog', '2026-09-02-a', '---\ntitle: First\n---\n');
		await api.create('blog', 'dated-by-front-matter', '---\ndate: 2024-05-06T10:00\n---\n');
		await api.create('blog', 'plain', 'No front matter');
		await api.create('notes', 'other-collection', 'Not in blog');
		localStorage.setItem('unrelated', 'x');
		expect(await api.list('blog')).toEqual([
			{ id: 'plain', title: '' },
			{ id: 'dated-by-front-matter', title: '', date: '2024-05-06' },
			{ id: '2026-09-02-a', title: 'First', date: '2026-09-02' },
			{ id: '2025-01-15-b', title: 'Second', date: '2025-01-15' },
		]);
	});

	it('takes the title and the date from the front matter only', async () => {
		await api.create('notes', 'body', 'Some text\ntitle: TODO\ndate: 2020-02-02\n');
		await api.create('notes', 'fenced', '---\ntitle: Real\n---\ntitle: Body\n');
		expect(await api.list('notes')).toEqual([
			{ id: 'fenced', title: 'Real' },
			{ id: 'body', title: '' },
		]);
	});

	it('skips damaged entries in a list, and rejects a read of one', async () => {
		await api.create('notes', 'fine', 'Fine');
		localStorage.setItem('gewrit:local:notes/bad-json', 'not json');
		localStorage.setItem('gewrit:local:notes/bad-shape', '{"text":1,"version":"x"}');
		localStorage.setItem('gewrit:local:notes/null', 'null');
		expect(await api.list('notes')).toEqual([{ id: 'fine', title: '' }]);
		for (const id of ['bad-json', 'bad-shape', 'null']) {
			await expect(api.read('notes', id)).rejects.toMatchObject({ kind: 'failed' });
		}
		await expect(api.save('notes', 'bad-json', 'x', '1')).rejects.toMatchObject({ kind: 'failed' });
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
		expect(localStorage.getItem('gewrit:local:notes/idea')).toBeNull();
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

	it('rejects when the browser storage is full', async () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Full', 'QuotaExceededError');
		});
		await expect(api.create('notes', 'idea', 'x')).rejects.toMatchObject({
			kind: 'failed',
			message: 'The browser storage is full.',
		});
	});
});
