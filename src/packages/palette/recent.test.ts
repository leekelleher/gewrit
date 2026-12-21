import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECENT_KEY, RECENT_LIMIT, readRecent, remember } from './recent.ts';

const stored = () => JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null');

beforeEach(() => localStorage.removeItem(RECENT_KEY));
afterEach(() => localStorage.removeItem(RECENT_KEY));

describe('readRecent', () => {
	it('is empty when nothing was kept', () => {
		expect(readRecent()).toEqual([]);
	});

	it('reads the list, and leaves out what is not an alias', () => {
		localStorage.setItem(RECENT_KEY, JSON.stringify(['A', 1, null, '', 'B']));
		expect(readRecent()).toEqual(['A', 'B']);
	});

	it('is empty for text that is not JSON, and for JSON that is not a list', () => {
		localStorage.setItem(RECENT_KEY, '{');
		expect(readRecent()).toEqual([]);
		localStorage.setItem(RECENT_KEY, '"A"');
		expect(readRecent()).toEqual([]);
	});

	it('reads no more than the limit', () => {
		localStorage.setItem(
			RECENT_KEY,
			JSON.stringify(Array.from({ length: RECENT_LIMIT + 3 }, (_, index) => `C${index}`)),
		);
		expect(readRecent()).toHaveLength(RECENT_LIMIT);
	});

	it('is empty when the storage cannot be read', () => {
		const storage = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {},
		};
		expect(readRecent(storage)).toEqual([]);
	});
});

describe('remember', () => {
	it('puts a command first, and lists it once', () => {
		remember('A');
		remember('B');
		remember('A');
		expect(stored()).toEqual(['A', 'B']);
	});

	it('drops the oldest commands past the limit', () => {
		for (let index = 0; index < RECENT_LIMIT + 2; index++) remember(`C${index}`);
		expect(stored()).toHaveLength(RECENT_LIMIT);
		expect(stored()[0]).toBe(`C${RECENT_LIMIT + 1}`);
	});

	it('does not fail when the storage cannot be written', () => {
		const storage = {
			getItem: () => null,
			setItem: () => {
				throw new Error('full');
			},
		};
		expect(() => remember('A', storage)).not.toThrow();
	});
});
