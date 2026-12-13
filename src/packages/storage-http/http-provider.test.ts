import { GW_ANY_VERSION, GwStorageError } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServerApi, settingsContext } from '../test-utils.ts';
import create from './http-provider.ts';
import { extensions } from './index.ts';

let restore: () => void;
let api: ReturnType<typeof create>;

beforeEach(() => {
	({ restore } = mockServerApi());
	api = create(settingsContext(extensions));
});

afterEach(() => {
	restore();
	vi.restoreAllMocks();
});

describe('storage-http', () => {
	it('is a storage provider that wins over storage-local', () => {
		expect(extensions[0]).toMatchObject({ type: 'storageProvider', weight: 10 });
	});

	it('has a setting for the server URL that only the site can set', () => {
		expect(extensions[1]).toMatchObject({
			type: 'setting',
			meta: { key: 'storage-http.url', default: 'api/', scope: 'site' },
		});
	});

	describe('the server URL', () => {
		it.each([
			['https://other.example/v1/', 'https://other.example/v1/collections'],
			['https://other.example/v1', 'https://other.example/v1/collections'],
			['/elsewhere/', `${location.origin}/elsewhere/collections`],
		])('uses %s', async (value, expected) => {
			const fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue(Response.json([]));
			await create(settingsContext(extensions, { 'storage-http.url': value })).collections();
			expect(String(fetchSpy.mock.calls[0]![0])).toBe(expected);
		});

		it('is api/ next to the page by default', async () => {
			const fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue(Response.json([]));
			await api.collections();
			expect(String(fetchSpy.mock.calls[0]![0])).toBe(`${location.origin}/api/collections`);
		});
	});

	it('lists the collections', async () => {
		expect(await api.collections()).toEqual([
			{ id: 'blog', label: 'Blog' },
			{ id: 'notes', label: 'Notes' },
		]);
	});

	it('lists the documents of a collection, newest first', async () => {
		const list = await api.list('blog');
		expect(list.map((d) => d.id)).toEqual(['2026-09-02-hello-gewrit', '2025-01-15-no-title', '2008-03-09-an-old-post']);
		expect(list[0]).toEqual({ id: '2026-09-02-hello-gewrit', title: 'Hello, Gewrit', date: '2026-09-02' });
	});

	it('reads a document, with its ETag as the version', async () => {
		const document = await api.read('notes', 'scratch');
		expect(document).toEqual({ id: 'scratch', text: 'Just some text.\n', version: '"1"' });
	});

	it('saves a document, and the version moves on', async () => {
		const { version } = await api.read('notes', 'scratch');
		expect(await api.save('notes', 'scratch', 'New text', version)).toEqual({ version: '"2"' });
		expect((await api.read('notes', 'scratch')).text).toBe('New text');
	});

	it('rejects a save of a stale version with a conflict, and writes nothing', async () => {
		await api.save('notes', 'scratch', 'First', '"1"');
		await expect(api.save('notes', 'scratch', 'Second', '"1"')).rejects.toMatchObject({
			name: 'GwStorageError',
			kind: 'conflict',
		});
		expect((await api.read('notes', 'scratch')).text).toBe('First');
	});

	it('overwrites with any version', async () => {
		await api.save('notes', 'scratch', 'First', '"1"');
		await api.save('notes', 'scratch', 'Forced', GW_ANY_VERSION);
		expect((await api.read('notes', 'scratch')).text).toBe('Forced');
	});

	it('creates a document', async () => {
		expect(await api.create('notes', 'new-note', 'Hi')).toEqual({ version: '"1"' });
		expect((await api.read('notes', 'new-note')).text).toBe('Hi');
	});

	it('rejects a create of an id that exists, and says which', async () => {
		await expect(api.create('notes', 'scratch', 'Hi')).rejects.toMatchObject({
			kind: 'exists',
			message: 'Document already exists: scratch',
		});
	});

	it('rejects a create of a bad id', async () => {
		await expect(api.create('notes', '../bad', 'Hi')).rejects.toMatchObject({ kind: 'invalid' });
	});

	it('rejects a document or a collection that is not there', async () => {
		await expect(api.read('notes', 'nope')).rejects.toMatchObject({ kind: 'not-found', message: 'Document not found' });
		await expect(api.list('nope')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('encodes ids and collections in the path', async () => {
		await expect(api.read('no/pe', 'a b')).rejects.toMatchObject({ kind: 'not-found' });
	});

	it('rejects when the server cannot be reached', async () => {
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		const error = await api.collections().catch((e: unknown) => e);
		expect(error).toBeInstanceOf(GwStorageError);
		expect(error).toMatchObject({ kind: 'failed', message: 'Could not reach the server.' });
		expect((error as GwStorageError).cause).toBeInstanceOf(TypeError);
	});

	it('rejects with the status when the server sends no problem document', async () => {
		window.fetch = async () => new Response('<h1>Bad gateway</h1>', { status: 502 });
		await expect(api.collections()).rejects.toMatchObject({ kind: 'failed', message: 'The server answered 502.' });
	});

	it('uses the title of the problem when there is no detail', async () => {
		window.fetch = async () =>
			Response.json(
				{ title: 'Nope', status: 400 },
				{ status: 400, headers: { 'Content-Type': 'application/problem+json' } },
			);
		await expect(api.collections()).rejects.toMatchObject({ kind: 'invalid', message: 'Nope' });
	});

	it('rejects when the server sends no ETag', async () => {
		window.fetch = async () => Response.json({ id: 'a', text: 'A' });
		await expect(api.read('notes', 'a')).rejects.toMatchObject({
			kind: 'failed',
			message: expect.stringContaining('ETag'),
		});
	});
});
