import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seed } from './fixtures.ts';
import { API_BASE, createHandlers } from './handlers.ts';
import { MockStore } from './store.ts';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());
beforeEach(() => server.use(...createHandlers(new MockStore(seed), ORIGIN)));
afterEach(() => server.resetHandlers());

const ORIGIN = 'http://localhost';
const url = (path: string) => `${ORIGIN}${API_BASE}${path}`;
const put = (path: string, text: string, ifMatch?: string) =>
	fetch(url(path), {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json', ...(ifMatch ? { 'If-Match': ifMatch } : {}) },
		body: JSON.stringify({ text }),
	});

describe('mock API', () => {
	it('lists the collections', async () => {
		const res = await fetch(url('/collections'));
		expect(await res.json()).toEqual([
			{ id: 'blog', label: 'Blog' },
			{ id: 'notes', label: 'Notes' },
		]);
	});

	it('lists documents newest first, with titles and dates', async () => {
		const res = await fetch(url('/collections/blog/documents'));
		expect(await res.json()).toEqual([
			{ id: '2026-09-02-hello-gewrit', title: 'Hello, Gewrit', date: '2026-09-02' },
			{ id: '2025-01-15-no-title', title: '', date: '2025-01-15' },
			{ id: '2008-03-09-an-old-post', title: 'An old post', date: '2008-03-09' },
		]);
	});

	it('answers 404 for an unknown collection or document', async () => {
		expect((await fetch(url('/collections/nope/documents'))).status).toBe(404);
		const res = await fetch(url('/collections/blog/documents/nope'));
		expect(res.status).toBe(404);
		expect(res.headers.get('Content-Type')).toBe('application/problem+json');
	});

	it('reads a document with an ETag', async () => {
		const res = await fetch(url('/collections/notes/documents/scratch'));
		expect(res.status).toBe(200);
		expect(res.headers.get('ETag')).toBe('"1"');
		expect(await res.json()).toEqual({ id: 'scratch', text: 'Just some text.\n' });
	});

	it('saves with a matching If-Match and returns a new ETag', async () => {
		const res = await put('/collections/notes/documents/scratch', 'Changed.\n', '"1"');
		expect(res.status).toBe(200);
		expect(res.headers.get('ETag')).toBe('"2"');
		const read = await fetch(url('/collections/notes/documents/scratch'));
		expect((await read.json()).text).toBe('Changed.\n');
	});

	it('answers 412 for a stale If-Match and does not write', async () => {
		await put('/collections/notes/documents/scratch', 'First.\n', '"1"');
		const res = await put('/collections/notes/documents/scratch', 'Second.\n', '"1"');
		expect(res.status).toBe(412);
		const read = await fetch(url('/collections/notes/documents/scratch'));
		expect((await read.json()).text).toBe('First.\n');
	});

	it('answers 428 when If-Match is missing', async () => {
		expect((await put('/collections/notes/documents/scratch', 'x')).status).toBe(428);
	});

	it('creates a document with 201, an ETag and a Location', async () => {
		const res = await fetch(url('/collections/notes/documents'), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id: 'fresh', text: 'New.\n' }),
		});
		expect(res.status).toBe(201);
		expect(res.headers.get('ETag')).toBe('"1"');
		expect(res.headers.get('Location')).toBe('/api/collections/notes/documents/fresh');
	});

	it('answers 409 when the document exists, and 400 for an invalid id', async () => {
		const post = (id: string) =>
			fetch(url('/collections/notes/documents'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id, text: 'x' }),
			});
		expect((await post('scratch')).status).toBe(409);
		expect((await post('../evil')).status).toBe(400);
	});
});
