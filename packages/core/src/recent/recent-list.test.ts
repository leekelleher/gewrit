import { afterEach, describe, expect, it } from 'vitest';
import { rankByRecent, recentList } from './recent-list.ts';

const KEY = 'gewrit:test-recent';
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

afterEach(() => localStorage.removeItem(KEY));

describe('recentList', () => {
	const list = recentList(KEY, 3, isText);

	it('is empty when nothing was kept, and for storage that is not a list', () => {
		expect(list.read()).toEqual([]);
		for (const value of ['{', '"A"', '{"a":1}']) {
			localStorage.setItem(KEY, value);
			expect(list.read()).toEqual([]);
		}
	});

	it('leaves out what is not an entry, and reads no more than the limit', () => {
		localStorage.setItem(KEY, JSON.stringify(['A', 1, null, '', 'B', 'C', 'D']));
		expect(list.read()).toEqual(['A', 'B', 'C']);
	});

	it('puts an entry first, lists it once, and drops the oldest past the limit', () => {
		for (const entry of ['A', 'B', 'A', 'C', 'D']) list.remember(entry);
		expect(stored()).toEqual(['D', 'C', 'A']);
	});

	it('compares entries with `same`', () => {
		const objects = recentList<{ id: string }>(
			KEY,
			3,
			(value): value is { id: string } => typeof (value as { id?: unknown })?.id === 'string',
			(a, b) => a.id === b.id,
		);
		objects.remember({ id: 'a' });
		objects.remember({ id: 'b' });
		objects.remember({ id: 'a' });
		expect(stored()).toEqual([{ id: 'a' }, { id: 'b' }]);
	});

	it('does not fail when the storage cannot be read or written', () => {
		const blocked = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {
				throw new Error('full');
			},
		};
		expect(list.read(blocked)).toEqual([]);
		expect(() => list.remember('A', blocked)).not.toThrow();
	});
});

describe('rankByRecent', () => {
	it('puts the recent items first in the order of the recent entries, and keeps the order of the others', () => {
		const items = ['a', 'b', 'c', 'd'];
		expect(rankByRecent(items, ['c', 'a'], (item, entry) => item === entry)).toEqual(['c', 'a', 'b', 'd']);
		expect(items).toEqual(['a', 'b', 'c', 'd']);
		expect(rankByRecent(items, [], (item, entry) => item === entry)).toEqual(items);
	});
});
