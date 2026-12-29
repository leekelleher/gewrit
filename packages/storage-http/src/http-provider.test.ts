import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_ANY_VERSION } from '@gewrit/documents';
import { settingsContext } from '@gewrit/test-utils';
import { extensions } from './extension.ts';
import create from './http-provider.ts';

const SETTING = 'storage-http.url';
const providerAt = (url?: string) => create(settingsContext(extensions, url === undefined ? {} : { [SETTING]: url }));
const api = providerAt();
const at = (path: string) => new URL(path, document.baseURI).href;

/** Answer every request with `body`, and say what was asked. */
function server(status: number, body?: unknown) {
	return vi
		.spyOn(globalThis, 'fetch')
		.mockImplementation(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
}

const asked = (fetch: ReturnType<typeof server>) => {
	const [url, init] = fetch.mock.calls[0]!;
	return { url: String(url), method: init?.method ?? 'GET', body: init?.body as string | undefined };
};

afterEach(() => {
	vi.restoreAllMocks();
	document.querySelector('base')?.remove();
});

describe('storage-http', () => {
	it('is a storage provider above the browser one, with a site setting for the URL of the server', () => {
		expect(extensions).toHaveLength(2);
		expect(extensions[0]).toMatchObject({ type: 'storageProvider', alias: 'Gw.StorageProvider.Http', weight: 10 });
		expect(extensions[1]).toMatchObject({
			type: 'setting',
			meta: { key: SETTING, valueType: 'string', default: 'api/', scope: 'site' },
		});
	});

	it('asks for the collections and the documents, and reads one', async () => {
		let fetch = server(200, [{ id: 'blog', label: 'blog' }]);
		expect(await api.collections()).toEqual([{ id: 'blog', label: 'blog' }]);
		expect(asked(fetch)).toMatchObject({ url: at('api/'), method: 'GET' });
		vi.restoreAllMocks();

		fetch = server(200, [{ id: 'a' }]);
		expect(await api.list('blog')).toEqual([{ id: 'a' }]);
		expect(asked(fetch).url).toBe(at('api/?collection=blog'));
		vi.restoreAllMocks();

		fetch = server(200, { id: 'a', text: 'x', version: 'v' });
		expect(await api.read('blog', 'a')).toEqual({ id: 'a', text: 'x', version: 'v' });
		expect(asked(fetch).url).toBe(at('api/?collection=blog&id=a'));
	});

	it('creates and saves with a PUT, and only a save sends a version', async () => {
		let fetch = server(200, { version: 'v1' });
		expect(await api.create('blog', 'a', 'x')).toEqual({ version: 'v1' });
		expect(asked(fetch)).toEqual({ url: at('api/?collection=blog&id=a'), method: 'PUT', body: '{"text":"x"}' });
		vi.restoreAllMocks();

		fetch = server(200, { version: 'v2' });
		expect(await api.save('blog', 'a', 'y', GW_ANY_VERSION)).toEqual({ version: 'v2' });
		expect(asked(fetch).body).toBe('{"text":"y","version":"*"}');
	});

	it('deletes with the version in the URL, and takes an answer with no content', async () => {
		const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
		await expect(api.delete('blog', 'a', 'v')).resolves.toBeUndefined();
		expect(asked(fetch)).toMatchObject({ url: at('api/?collection=blog&id=a&version=v'), method: 'DELETE' });
	});

	it('gives up on a server that does not answer', async () => {
		const timeout = vi
			.spyOn(AbortSignal, 'timeout')
			.mockImplementation(() => AbortSignal.abort(new DOMException('Timed out', 'TimeoutError')));
		vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
			init?.signal?.throwIfAborted();
			return new Response('{}');
		});
		await expect(api.save('blog', 'a', 'x', 'v')).rejects.toMatchObject({
			kind: 'failed',
			message: 'The server did not answer in time.',
		});
		expect(timeout).toHaveBeenCalledWith(30_000);
	});

	it('gives up on an answer that stops halfway', async () => {
		const controller = new AbortController();
		vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
		// The headers came, and the body does not.
		const response = new Response('{');
		vi.spyOn(response, 'json').mockImplementation(async () => {
			controller.abort();
			throw new DOMException('Timed out', 'TimeoutError');
		});
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
		await expect(api.list('blog')).rejects.toMatchObject({ message: 'The server did not answer in time.' });
	});

	it('rejects with the kind and the message of the server', async () => {
		server(412, { kind: 'conflict', message: 'It changed.' });
		await expect(api.save('blog', 'a', 'x', 'old')).rejects.toMatchObject({
			name: 'GwStorageError',
			kind: 'conflict',
			message: 'It changed.',
		});
	});

	it('rejects with failed when the answer is not what the server sends', async () => {
		server(500, { kind: 'other' });
		await expect(api.list('blog')).rejects.toMatchObject({ kind: 'failed', message: 'The server answered 500.' });
		vi.restoreAllMocks();

		// An error page of the web server, or a host that does not run PHP.
		for (const status of [200, 401]) {
			server(status, '<!doctype html>');
			await expect(api.list('blog')).rejects.toMatchObject({
				kind: 'failed',
				message: `The server answered ${status}, and not with JSON.`,
			});
			vi.restoreAllMocks();
		}

		server(502, 'null');
		await expect(api.list('blog')).rejects.toMatchObject({ kind: 'failed', message: 'The server answered 502.' });
	});

	it('rejects a read, a create and a save that get no version', async () => {
		for (const body of [{}, null, { version: 1 }, { version: '' }]) {
			server(200, body);
			for (const call of [api.read('blog', 'a'), api.create('blog', 'a', 'x'), api.save('blog', 'a', 'x', 'v')]) {
				await expect(call).rejects.toMatchObject({ kind: 'failed', message: 'The server sent no version.' });
			}
			vi.restoreAllMocks();
		}
	});

	it('rejects with failed when there is no network', async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
		await expect(api.collections()).rejects.toMatchObject({ kind: 'failed', message: 'The server cannot be reached.' });
	});

	it('takes a path of the site, with or without a slash at the end, relative to the page', async () => {
		const base = document.head.appendChild(document.createElement('base'));
		base.href = `${location.origin}/editor/`;
		for (const [setting, url] of [
			[undefined, '/editor/api/'],
			['server', '/editor/server/'],
			['server/', '/editor/server/'],
			['/api', '/api/'],
			[`${location.origin}/api/`, '/api/'],
		] as const) {
			const fetch = server(200, []);
			await providerAt(setting).collections();
			expect(asked(fetch).url, String(setting)).toBe(`${location.origin}${url}`);
			vi.restoreAllMocks();
		}
	});

	it('refuses a URL of another origin, and a text that is not a URL, and names the setting', async () => {
		const fetch = server(200, []);
		for (const url of ['https://example.com/api/', '//example.com/api/', 'http://[', 'data:text/plain,x']) {
			await expect(providerAt(url).collections()).rejects.toMatchObject({
				kind: 'failed',
				message: `The setting storage-http.url must be a path of this site: "${url}".`,
			});
		}
		expect(fetch).not.toHaveBeenCalled();
	});
});
