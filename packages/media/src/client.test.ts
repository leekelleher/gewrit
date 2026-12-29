import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaClient } from './client.ts';

const at = (path: string) => new URL(path, document.baseURI).href;

/** Answer every request with `body`. */
function server(status: number, body?: unknown) {
	return vi
		.spyOn(globalThis, 'fetch')
		.mockImplementation(
			async () =>
				new Response(body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body), { status }),
		);
}

const asked = (fetch: ReturnType<typeof server>) => {
	const [url, init] = fetch.mock.calls.at(-1)!;
	return { url: String(url), method: init?.method ?? 'GET', body: init?.body };
};

afterEach(() => vi.restoreAllMocks());

describe('mediaClient', () => {
	it('lists, uploads and deletes images at the URL of the setting', async () => {
		const client = mediaClient('media');
		const image = { name: 'a.png', url: '/assets/a.png', size: 1 };

		let fetch = server(200, [image]);
		expect(await client.list()).toEqual([image]);
		expect(asked(fetch)).toMatchObject({ url: at('media/'), method: 'GET' });

		const blob = new Blob(['x']);
		fetch = server(200, { name: 'my-photo.png', url: '/assets/my-photo.png' });
		expect(await client.upload('My Photo.png', blob)).toEqual({ name: 'my-photo.png', url: '/assets/my-photo.png' });
		// JSON, because a firewall of a web host can refuse a body of another type.
		expect(asked(fetch)).toEqual({ url: at('media/?name=My+Photo.png'), method: 'PUT', body: '{"data":"eA=="}' });
		expect(fetch.mock.calls.at(-1)![1]!.headers).toEqual({ 'Content-Type': 'application/json' });

		fetch = server(204);
		await client.remove('a.png');
		expect(asked(fetch)).toMatchObject({ url: at('media/?name=a.png'), method: 'DELETE' });
	});

	it('sends every byte of a large image', async () => {
		const bytes = new Uint8Array(100_000).map((_, index) => index % 256);
		const fetch = server(200, { name: 'a.png', url: '/a.png' });
		await mediaClient('media/').upload('a.png', new Blob([bytes]));
		const { data } = JSON.parse(asked(fetch).body as string) as { data: string };
		expect(Uint8Array.from(atob(data), (character) => character.charCodeAt(0))).toEqual(bytes);
	});

	it('says what went wrong', async () => {
		const client = mediaClient('media/');
		server(415, { kind: 'failed', message: 'Not an image.' });
		await expect(client.list()).rejects.toThrow('Not an image.');
		server(413, '<h1>Too large</h1>');
		await expect(client.list()).rejects.toThrow('The file is too large for the server.');
		server(500, '<h1>Error</h1>');
		await expect(client.list()).rejects.toThrow('The server answered 500, and not with JSON.');
		server(500, {});
		await expect(client.list()).rejects.toThrow('The server answered 500.');
		server(500, null);
		await expect(client.list()).rejects.toThrow('The server answered 500.');
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
		await expect(client.list()).rejects.toThrow('The server cannot be reached.');
	});

	it('gives up on a server that does not answer, and gives an upload longer', async () => {
		const timeout = vi
			.spyOn(AbortSignal, 'timeout')
			.mockImplementation(() => AbortSignal.abort(new DOMException('Timed out', 'TimeoutError')));
		vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
			init?.signal?.throwIfAborted();
			return new Response('[]');
		});
		await expect(mediaClient('media/').list()).rejects.toThrow('The server did not answer in time.');
		expect(timeout).toHaveBeenLastCalledWith(30_000);
		await expect(mediaClient('media/').upload('a.png', new Blob(['x']))).rejects.toThrow('did not answer in time');
		expect(timeout).toHaveBeenLastCalledWith(180_000);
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
		await expect(mediaClient('media/').list()).rejects.toThrow('The server did not answer in time.');
	});

	it('takes a URL of this site only', async () => {
		const fetch = server(200, []);
		for (const setting of ['https://example.com/media/', 'http://[']) {
			await expect(mediaClient(setting).list()).rejects.toThrow('media.url must be a path of this site');
		}
		expect(fetch).not.toHaveBeenCalled();
	});
});
