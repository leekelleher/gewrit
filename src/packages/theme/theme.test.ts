import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyStoredScheme, currentScheme, STORAGE_KEY, toggleScheme } from './theme.ts';

const token = () => document.documentElement.style.getPropertyValue('--gw-color-scheme');

/** Pretend the system prefers a scheme. */
function system(scheme: 'light' | 'dark') {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: scheme === 'dark' && query === '(prefers-color-scheme: dark)' }) as MediaQueryList,
	);
}

beforeEach(() => localStorage.clear());
afterEach(() => {
	localStorage.clear();
	document.documentElement.style.removeProperty('--gw-color-scheme');
	vi.restoreAllMocks();
});

describe('currentScheme', () => {
	it('follows the system when the user has not chosen', () => {
		system('dark');
		expect(currentScheme()).toBe('dark');
		system('light');
		expect(currentScheme()).toBe('light');
	});

	it('follows the choice of the user', () => {
		system('light');
		localStorage.setItem(STORAGE_KEY, 'dark');
		expect(currentScheme()).toBe('dark');
	});

	it('ignores a stored value that is not a scheme', () => {
		system('dark');
		localStorage.setItem(STORAGE_KEY, 'purple');
		expect(currentScheme()).toBe('dark');
	});
});

describe('applyStoredScheme', () => {
	it('puts the choice of the user on the page', () => {
		localStorage.setItem(STORAGE_KEY, 'dark');
		applyStoredScheme();
		expect(token()).toBe('dark');
	});

	it('leaves the page to the system when the user has not chosen', () => {
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		applyStoredScheme();
		expect(token()).toBe('');
	});
});

describe('toggleScheme', () => {
	it('switches from the system scheme, and back, and remembers it', () => {
		system('light');
		expect(toggleScheme()).toBe('dark');
		expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
		expect(token()).toBe('dark');
		expect(toggleScheme()).toBe('light');
		expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
		expect(token()).toBe('light');
	});

	it('switches from a dark system to light first', () => {
		system('dark');
		expect(toggleScheme()).toBe('light');
	});
});
