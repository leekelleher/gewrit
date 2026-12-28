import { afterEach, describe, expect, it, vi } from 'vitest';
import { settingsContext } from '@gewrit/test-utils';
import { extensions } from './extension.ts';
import { applyScheme, currentScheme, SCHEME_KEY, toggleScheme } from './theme.ts';

const token = () => document.documentElement.style.getPropertyValue('--gw-color-scheme');
const settings = () => settingsContext(extensions).settings;

/** Pretend the system prefers a scheme. */
function system(scheme: 'light' | 'dark') {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: scheme === 'dark' && query === '(prefers-color-scheme: dark)' }) as MediaQueryList,
	);
}

afterEach(() => {
	document.documentElement.style.removeProperty('--gw-color-scheme');
	vi.restoreAllMocks();
});

describe('currentScheme', () => {
	it('follows the system when the user has not chosen', () => {
		system('dark');
		expect(currentScheme(settings())).toBe('dark');
		system('light');
		expect(currentScheme(settings())).toBe('light');
	});

	it('follows the choice of the user', () => {
		system('light');
		const own = settings();
		own.set(SCHEME_KEY, 'dark');
		expect(currentScheme(own)).toBe('dark');
	});

	it('follows the system when the user chose system', () => {
		system('dark');
		const own = settings();
		own.set(SCHEME_KEY, 'system');
		expect(currentScheme(own)).toBe('dark');
	});
});

describe('applyScheme', () => {
	it.each(['light', 'dark'])('puts %s on the page', (scheme) => {
		applyScheme(scheme);
		expect(token()).toBe(scheme);
	});

	it('leaves the page to the system for system, or for anything else', () => {
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		applyScheme('system');
		expect(token()).toBe('');
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		applyScheme(42);
		expect(token()).toBe('');
	});
});

describe('toggleScheme', () => {
	it('switches from the system scheme, and back, and remembers it', () => {
		system('light');
		const own = settings();
		expect(toggleScheme(own)).toBe('dark');
		expect(own.get(SCHEME_KEY)).toBe('dark');
		expect(toggleScheme(own)).toBe('light');
		expect(own.get(SCHEME_KEY)).toBe('light');
	});

	it('switches from a dark system to light first', () => {
		system('dark');
		expect(toggleScheme(settings())).toBe('light');
	});
});
