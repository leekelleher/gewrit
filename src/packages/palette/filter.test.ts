import { describe, expect, it } from 'vitest';
import { matches } from './filter.ts';

describe('matches', () => {
	it('accepts any text for an empty query, or one of blanks', () => {
		expect(matches(['Sort lines'], '')).toBe(true);
		expect(matches([], '   ')).toBe(true);
	});

	it('does not care about case', () => {
		expect(matches(['Sort lines'], 'SORT')).toBe(true);
		expect(matches(['sort lines'], 'Lines')).toBe(true);
	});

	it('takes the words in any order, and each must be there', () => {
		expect(matches(['Sort lines'], 'lines sort')).toBe(true);
		expect(matches(['Sort lines'], 'sort words')).toBe(false);
	});

	it('looks in every text', () => {
		expect(matches(['Hello, Gewrit', 'blog/2026-09-02-hello-gewrit'], 'blog hello')).toBe(true);
		expect(matches(['Hello, Gewrit', ''], 'blog')).toBe(false);
	});
});
