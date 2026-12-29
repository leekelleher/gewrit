import { GW_SETTINGS_CONTEXT } from '@gewrit/core';
import { GwStorageError } from '@gewrit/documents';
import type {
	GwCollection,
	GwDocumentSummary,
	GwStorageErrorKind,
	GwStorageProviderApi,
	GwStorageProviderFactory,
	GwStoredDocument,
} from '@gewrit/documents';

/**
 * Documents on a server with the HTTP API of this package's README.md, at the URL of the site setting
 * `storage-http.url`.
 */

const KINDS: readonly unknown[] = [
	'conflict',
	'exists',
	'not-found',
	'invalid',
	'failed',
] satisfies GwStorageErrorKind[];

/** How long a request may take, in milliseconds. Without a limit, a save that hangs blocks every later one. */
const TIMEOUT = 30_000;

/** The URL of the server. It must be on the origin of the page: the server allows no other, and the login is the page's. */
function endpoint(setting: string): URL {
	let url: URL | undefined;
	try {
		url = new URL(setting.endsWith('/') ? setting : `${setting}/`, document.baseURI);
	} catch {
		// Not a URL: the same message as for one of another origin.
	}
	if (url?.origin !== new URL(document.baseURI).origin) {
		throw new GwStorageError('failed', `The setting storage-http.url must be a path of this site: "${setting}".`);
	}
	return url;
}

/** One call of the API. Whatever goes wrong becomes a `GwStorageError`. */
async function request<T>(setting: string, params: Record<string, string>, init?: RequestInit): Promise<T> {
	const url = endpoint(setting);
	url.search = new URLSearchParams(params).toString();
	const signal = AbortSignal.timeout(TIMEOUT);
	const late = 'The server did not answer in time.';
	let response: Response;
	try {
		response = await fetch(url, { cache: 'no-store', signal, ...init });
	} catch (cause) {
		throw new GwStorageError('failed', signal.aborted ? late : 'The server cannot be reached.', { cause });
	}
	if (response.status === 204) return undefined as T;
	let body: unknown;
	try {
		body = await response.json();
	} catch (cause) {
		// An error page of the web server, or a host that does not run PHP.
		const answer = `The server answered ${response.status}, and not with JSON.`;
		throw new GwStorageError('failed', signal.aborted ? late : answer, { cause });
	}
	if (response.ok) return body as T;
	const failure = body as { kind?: unknown; message?: unknown } | null;
	throw new GwStorageError(
		KINDS.includes(failure?.kind) ? (failure!.kind as GwStorageErrorKind) : 'failed',
		typeof failure?.message === 'string' ? failure.message : `The server answered ${response.status}.`,
	);
}

/** An answer that must have a version: without one, the next save would be sent as a create. */
async function versioned<T extends { version: string }>(answer: Promise<T>): Promise<T> {
	const body = await answer;
	const version: unknown = (body as T | null)?.version;
	if (typeof version !== 'string' || version === '') {
		throw new GwStorageError('failed', 'The server sent no version.');
	}
	return body;
}

const api = (url: string): GwStorageProviderApi => {
	const put = (collection: string, id: string, body: { text: string; version?: string }) =>
		versioned(
			request<{ version: string }>(
				url,
				{ collection, id },
				{ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
			),
		);

	return {
		collections: () => request<GwCollection[]>(url, {}),
		list: (collection) => request<GwDocumentSummary[]>(url, { collection }),
		read: (collection, id) => versioned(request<GwStoredDocument>(url, { collection, id })),
		create: (collection, id, text) => put(collection, id, { text }),
		save: (collection, id, text, version) => put(collection, id, { text, version }),
		delete: (collection, id, version) => request<void>(url, { collection, id, version }, { method: 'DELETE' }),
	};
};

// The URL is checked when it is used: the document manager replaces the message of a factory that throws.
const create: GwStorageProviderFactory = (ctx) => api(String(ctx.consume(GW_SETTINGS_CONTEXT).get('storage-http.url')));

export default create;
