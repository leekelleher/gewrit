import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { GwSettingManifest } from '../extension-registry/manifest-types.ts';
import { GwSettingsManager, SETTINGS_STORAGE_KEY } from './settings.ts';

function setting(key: string, meta: Partial<GwSettingManifest['meta']> = {}): GwSettingManifest {
	return {
		type: 'setting',
		alias: `Test.Setting.${key}`,
		name: key,
		meta: { key, valueType: 'string', default: 'fallback', scope: 'user', ...meta },
	};
}

class FakeStorage {
	data = new Map<string, string>();
	failOnSet = false;
	getItem(key: string) {
		return this.data.get(key) ?? null;
	}
	setItem(key: string, value: string) {
		if (this.failOnSet) throw new Error('full');
		this.data.set(key, value);
	}
}

describe('GwSettingsManager', () => {
	let registry: GwExtensionRegistry;
	let storage: FakeStorage;
	let settings: GwSettingsManager;
	let warn: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		registry = new GwExtensionRegistry();
		registry.registerMany([
			setting('a.user'),
			setting('a.site', { scope: 'site', default: 'site-default' }),
			setting('a.mode', { options: ['x', 'y'], default: 'x' }),
			setting('a.count', { valueType: 'number', default: 1 }),
		]);
		storage = new FakeStorage();
		settings = new GwSettingsManager(registry, storage);
		warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	});

	afterEach(() => warn.mockRestore());

	it('gives the default of the manifest', () => {
		expect(settings.get('a.user')).toBe('fallback');
	});

	it('prefers the value of the site over the default', () => {
		settings.configure({ 'a.user': 'from-site', 'a.site': 'locked' });
		expect(settings.get('a.user')).toBe('from-site');
		expect(settings.get('a.site')).toBe('locked');
	});

	it('prefers the value of the user over the site', () => {
		settings.configure({ 'a.user': 'from-site' });
		settings.set('a.user', 'mine');
		expect(settings.get('a.user')).toBe('mine');
	});

	it('keeps the value of the user in storage, and reads it again', () => {
		settings.set('a.user', 'mine');
		expect(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)!)).toEqual({ 'a.user': 'mine' });
		expect(new GwSettingsManager(registry, storage).get('a.user')).toBe('mine');
	});

	it('does not use a stored value for a site setting', () => {
		storage.data.set(SETTINGS_STORAGE_KEY, JSON.stringify({ 'a.site': 'sneaky' }));
		expect(new GwSettingsManager(registry, storage).get('a.site')).toBe('site-default');
	});

	it('throws for an unknown key', () => {
		expect(() => settings.get('nope')).toThrow('There is no setting "nope"');
		expect(() => settings.set('nope', 'x')).toThrow('There is no setting');
	});

	it('throws when a site setting is set', () => {
		expect(() => settings.set('a.site', 'x')).toThrow('site configuration');
	});

	it('throws for a value of the wrong type or outside the options', () => {
		expect(() => settings.set('a.count', 'many')).toThrow('not a valid value');
		expect(() => settings.set('a.mode', 'z')).toThrow('not a valid value');
	});

	it('ignores a value of the site that does not fit, with a warning', () => {
		settings.configure({ 'a.count': 'many', 'a.mode': 'z' });
		expect(settings.get('a.count')).toBe(1);
		expect(settings.get('a.mode')).toBe('x');
		expect(warn).toHaveBeenCalledTimes(2);
	});

	it('warns once for a value that does not fit, not on every read', () => {
		settings.configure({ 'a.count': 'many' });
		settings.get('a.count');
		settings.get('a.count');
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('ignores a stored value that does not fit, with a warning', () => {
		storage.data.set(SETTINGS_STORAGE_KEY, JSON.stringify({ 'a.mode': 'z' }));
		expect(new GwSettingsManager(registry, storage).get('a.mode')).toBe('x');
		expect(warn).toHaveBeenCalled();
	});

	it.each(['not json', '[1]', 'null'])('ignores stored settings that are damaged (%s)', (raw) => {
		storage.data.set(SETTINGS_STORAGE_KEY, raw);
		const damaged = new GwSettingsManager(registry, storage);
		expect(damaged.get('a.user')).toBe('fallback');
		expect(warn).toHaveBeenCalledWith('Ignoring the stored settings: they are damaged.');
	});

	it('keeps the value for this page when storage fails', () => {
		storage.failOnSet = true;
		settings.set('a.user', 'mine');
		expect(settings.get('a.user')).toBe('mine');
		expect(warn).toHaveBeenCalledWith(
			'Could not save the settings. They apply until the page closes.',
			expect.any(Error),
		);
	});

	describe('observe', () => {
		it('starts with the value and follows changes', () => {
			const seen: unknown[] = [];
			const stop = settings.observe('a.user').subscribe((value) => seen.push(value));
			settings.set('a.user', 'one');
			settings.configure({ 'a.user': 'from-site' });
			settings.set('a.user', 'from-site');
			stop();
			settings.set('a.user', 'two');
			expect(seen).toEqual(['fallback', 'one', 'from-site']);
		});

		it('does not notify when another key changes', () => {
			const seen: unknown[] = [];
			settings.observe('a.user').subscribe((value) => seen.push(value));
			settings.set('a.mode', 'y');
			expect(seen).toEqual(['fallback']);
		});

		it('reads the current value with get()', () => {
			settings.set('a.user', 'mine');
			expect(settings.observe('a.user').get()).toBe('mine');
		});
	});

	describe('two tabs', () => {
		/** Another tab wrote these values, and the browser tells this one. */
		const written = (values: unknown, key: string | null = SETTINGS_STORAGE_KEY) => {
			storage.data.set(SETTINGS_STORAGE_KEY, JSON.stringify(values));
			window.dispatchEvent(new StorageEvent('storage', { key }));
		};

		afterEach(() => settings.stop());

		it('takes over the values that another tab stored', () => {
			const seen: unknown[] = [];
			settings.observe('a.user').subscribe((value) => seen.push(value));
			settings.start();
			written({ 'a.user': 'theirs' });
			expect(seen).toEqual(['fallback', 'theirs']);
		});

		it('keeps the change of the other tab when it then changes a setting', () => {
			settings.start();
			written({ 'a.user': 'theirs' });
			settings.set('a.mode', 'y');
			expect(settings.get('a.user')).toBe('theirs');
		});

		it('follows a cleared storage, which has no key', () => {
			settings.set('a.user', 'mine');
			settings.start();
			storage.data.clear();
			window.dispatchEvent(new StorageEvent('storage', { key: null }));
			expect(settings.get('a.user')).toBe('fallback');
		});

		it('ignores the keys of others, and everything after stop()', () => {
			settings.start();
			written({ 'a.user': 'theirs' }, 'other');
			expect(settings.get('a.user')).toBe('fallback');
			settings.stop();
			written({ 'a.user': 'theirs' });
			expect(settings.get('a.user')).toBe('fallback');
		});
	});

	it('uses localStorage by default', () => {
		localStorage.removeItem(SETTINGS_STORAGE_KEY);
		const fromBrowser = new GwSettingsManager(registry);
		fromBrowser.set('a.user', 'mine');
		expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toContain('mine');
		localStorage.removeItem(SETTINGS_STORAGE_KEY);
	});
});
