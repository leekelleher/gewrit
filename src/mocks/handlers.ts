import { http, HttpResponse } from 'msw';
import { seed } from './fixtures.ts';
import { etag, MockStore, type MockCollection } from './store.ts';

export const API_BASE = '/api';

const DOCUMENT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function problem(status: number, title: string, detail?: string) {
	return HttpResponse.json(
		{ type: 'about:blank', title, status, ...(detail ? { detail } : {}) },
		{ status, headers: { 'Content-Type': 'application/problem+json' } },
	);
}

function field(text: string, name: string): string {
	return text.match(new RegExp(`^${name}:[ \\t]*(.*?)[ \\t]*$`, 'm'))?.[1]?.replace(/^["']|["']$/g, '') ?? '';
}

function summarise(collection: MockCollection) {
	return [...collection.documents.values()]
		.sort((a, b) => b.id.localeCompare(a.id))
		.map((d) => {
			const date = d.id.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? field(d.text, 'date').match(/^\d{4}-\d{2}-\d{2}/)?.[0];
			return { id: d.id, title: field(d.text, 'title'), ...(date ? { date } : {}) };
		});
}

/**
 * Build the handlers over a store. Tests create their own store so that they do not share state.
 * `origin` is empty in the browser (relative URLs). Node has no location, so tests pass one.
 */
export function createHandlers(store: MockStore, origin = '') {
	const base = `${origin}${API_BASE}/collections`;

	return [
		http.get(base, () => HttpResponse.json(store.collections().map(({ id, label }) => ({ id, label })))),

		http.get(`${base}/:collection/documents`, ({ params }) => {
			const collection = store.collection(String(params.collection));
			if (!collection) return problem(404, 'Collection not found');
			return HttpResponse.json(summarise(collection));
		}),

		http.post(`${base}/:collection/documents`, async ({ params, request }) => {
			const collection = store.collection(String(params.collection));
			if (!collection) return problem(404, 'Collection not found');
			const body = (await request.json().catch(() => null)) as { id?: unknown; text?: unknown } | null;
			if (typeof body?.id !== 'string' || !DOCUMENT_ID.test(body.id) || typeof body.text !== 'string') {
				return problem(400, 'Invalid document', 'Expected { id, text } with a valid id.');
			}
			if (collection.documents.has(body.id)) return problem(409, 'Document already exists', body.id);
			const doc = { id: body.id, text: body.text, version: 1 };
			collection.documents.set(doc.id, doc);
			return HttpResponse.json(
				{ id: doc.id, text: doc.text },
				{
					status: 201,
					headers: { ETag: etag(doc), Location: `${API_BASE}/collections/${collection.id}/documents/${doc.id}` },
				},
			);
		}),

		http.get(`${base}/:collection/documents/:id`, ({ params }) => {
			const doc = store.collection(String(params.collection))?.documents.get(String(params.id));
			if (!doc) return problem(404, 'Document not found');
			return HttpResponse.json({ id: doc.id, text: doc.text }, { headers: { ETag: etag(doc) } });
		}),

		http.put(`${base}/:collection/documents/:id`, async ({ params, request }) => {
			const doc = store.collection(String(params.collection))?.documents.get(String(params.id));
			if (!doc) return problem(404, 'Document not found');
			const ifMatch = request.headers.get('If-Match');
			if (!ifMatch) return problem(428, 'If-Match header required');
			if (ifMatch !== '*' && ifMatch !== etag(doc)) {
				return problem(412, 'Document changed', 'It changed since it was read. Reload it.');
			}
			const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
			if (typeof body?.text !== 'string') return problem(400, 'Invalid document', 'Expected { text }.');
			doc.text = body.text;
			doc.version += 1;
			return HttpResponse.json({ id: doc.id, text: doc.text }, { headers: { ETag: etag(doc) } });
		}),
	];
}

export const handlers = createHandlers(new MockStore(seed));
