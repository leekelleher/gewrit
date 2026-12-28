import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.ts';

function stubFetch(body: unknown, init?: ResponseInit) {
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), init)));
}

describe('loadConfig', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns a copy of the packages list, with no settings by default', async () => {
		stubFetch({ packages: ['/a.js', '/b.js'] });
		expect(await loadConfig('/gewrit.config.json')).toEqual({ packages: ['/a.js', '/b.js'], settings: {} });
	});

	it('returns the settings of the site', async () => {
		stubFetch({ packages: [], settings: { 'a.url': '/x/', 'a.count': 2, 'a.on': true } });
		expect((await loadConfig('/gewrit.config.json')).settings).toEqual({ 'a.url': '/x/', 'a.count': 2, 'a.on': true });
	});

	it.each(['text', null, [1], { 'a.b': { c: 1 } }, { 'a.b': null }])(
		'rejects invalid settings: %j',
		async (settings) => {
			stubFetch({ packages: [], settings });
			await expect(loadConfig('/gewrit.config.json')).rejects.toThrow('"settings"');
		},
	);

	it('rejects a failed response', async () => {
		stubFetch({}, { status: 404 });
		await expect(loadConfig('/gewrit.config.json')).rejects.toThrow('(404)');
	});

	it.each([null, 'text', {}, { packages: 'a' }, { packages: [1] }])('rejects an invalid shape: %j', async (body) => {
		stubFetch(body);
		await expect(loadConfig('/gewrit.config.json')).rejects.toThrow('"packages" array of strings');
	});
});
