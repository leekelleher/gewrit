import { describe, expect, it } from 'vitest';
import { fileName, slug } from './filename.ts';

describe('slug', () => {
	it('makes lower case words with hyphens', () => {
		expect(slug('Winter in the Garden!')).toBe('winter-in-the-garden');
		expect(slug('  -- ')).toBe('');
	});

	it('writes the Danish letters out, and drops other accents', () => {
		expect(slug('Blåbærgrød på Ærø')).toBe('blaabaergroed-paa-aeroe');
		expect(slug('Crème brûlée')).toBe('creme-brulee');
	});
});

describe('fileName', () => {
	it('puts the slugs of the fields in the pattern', () => {
		expect(fileName('{date}-{title}', { date: '2026-12-28', title: 'Winter' })).toBe('2026-12-28-winter');
		expect(fileName('{title}_{rating}', { title: 'Dune', rating: 4 })).toBe('dune_4');
		expect(fileName('{tags}', { tags: ['a b', 'c'] })).toBe('a-b-c');
	});

	it('leaves out an empty field with its separator', () => {
		expect(fileName('{date}-{title}', { title: 'Winter' })).toBe('winter');
		expect(fileName('{date}-{title}', { date: '2026-12-28', title: '' })).toBe('2026-12-28');
		expect(fileName('{a}-{b}-{c}', { a: 'x', c: 'z' })).toBe('x-z');
		expect(fileName('{date}-{title}', {})).toBe('');
	});

	it('keeps the result a valid id', () => {
		expect(fileName('Film: {title}', { title: 'Dune' })).toBe('Film-Dune'.replace('Dune', 'dune'));
	});
});
