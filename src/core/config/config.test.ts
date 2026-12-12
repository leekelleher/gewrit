import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.ts';

function stubFetch(body: unknown, init?: ResponseInit) {
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), init)));
}

describe('loadConfig', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns a copy of the packages list', async () => {
		stubFetch({ packages: ['/a.js', '/b.js'] });
		expect(await loadConfig('/gewrit.config.json')).toEqual({ packages: ['/a.js', '/b.js'] });
	});

	it('rejects a failed response', async () => {
		stubFetch({}, { status: 404 });
		await expect(loadConfig('/gewrit.config.json')).rejects.toThrow('(404)');
	});

	it.each([null, 'text', {}, { packages: 'a' }, { packages: [1] }])('rejects an invalid shape: %j', async (body) => {
		stubFetch(body);
		await expect(loadConfig('/gewrit.config.json')).rejects.toThrow('"packages" array of strings');
	});
});
