import { GwStorageError } from '@gewrit/core';
import type { GwStorageErrorKind, GwStorageProviderApi } from '@gewrit/core';

/**
 * The Gewrit server API (`src/api/openapi.yaml`), at `api/` next to the page.
 * The `ETag` of a document is its version.
 */

const KINDS: Record<number, GwStorageErrorKind> = { 400: 'invalid', 404: 'not-found', 409: 'exists', 412: 'conflict' };

const url = (path: string): URL => new URL(path, new URL('api/', document.baseURI));

const documents = (collection: string): string => `collections/${encodeURIComponent(collection)}/documents`;

async function toError(response: Response): Promise<GwStorageError> {
	const problem = (await response.json().catch(() => undefined)) as { title?: string; detail?: string } | undefined;
	const message =
		[problem?.title, problem?.detail].filter(Boolean).join(': ') || `The server answered ${response.status}.`;
	return new GwStorageError(KINDS[response.status] ?? 'failed', message);
}

async function request(path: string, init?: RequestInit): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(url(path), init);
	} catch (cause) {
		throw new GwStorageError('failed', 'Could not reach the server.', { cause });
	}
	if (!response.ok) throw await toError(response);
	return response;
}

function versionOf(response: Response): string {
	const version = response.headers.get('ETag');
	if (!version) throw new GwStorageError('failed', 'The server did not send an ETag.');
	return version;
}

const json = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
	headers: { 'Content-Type': 'application/json', ...headers },
	body: JSON.stringify(body),
});

const api: GwStorageProviderApi = {
	async collections() {
		return (await request('collections')).json();
	},

	async list(collection) {
		return (await request(documents(collection))).json();
	},

	async read(collection, id) {
		const response = await request(`${documents(collection)}/${encodeURIComponent(id)}`);
		const document = (await response.json()) as { id: string; text: string };
		return { id: document.id, text: document.text, version: versionOf(response) };
	},

	async create(collection, id, text) {
		const response = await request(documents(collection), { method: 'POST', ...json({ id, text }) });
		return { version: versionOf(response) };
	},

	async save(collection, id, text, version) {
		const response = await request(`${documents(collection)}/${encodeURIComponent(id)}`, {
			method: 'PUT',
			...json({ text }, { 'If-Match': version }),
		});
		return { version: versionOf(response) };
	},
};

export default api;
