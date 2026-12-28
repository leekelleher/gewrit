import { describe, expect, it, vi } from 'vitest';
import { select, shallowArrayEqual } from './observable.ts';
import { State } from './state.ts';

describe('shallowArrayEqual', () => {
	it('is true for the same items in the same order', () => {
		const item = {};
		expect(shallowArrayEqual([1, item], [1, item])).toBe(true);
		expect(shallowArrayEqual([], [])).toBe(true);
	});

	it('is false for a different length or a different item', () => {
		expect(shallowArrayEqual([1], [1, 2])).toBe(false);
		expect(shallowArrayEqual([{}], [{}])).toBe(false);
	});
});

describe('select', () => {
	it('derives the current value on get()', () => {
		const state = new State(2);
		expect(select(state, (n) => n * 2).get()).toBe(4);
		state.set(3);
		expect(select(state, (n) => n * 2).get()).toBe(6);
	});

	it('calls a new observer straight away, or not with immediate: false', () => {
		const derived = select(new State(1), (n) => n + 1);
		const first = vi.fn();
		const second = vi.fn();
		derived.subscribe(first);
		derived.subscribe(second, { immediate: false });
		expect(first).toHaveBeenCalledExactlyOnceWith(2);
		expect(second).not.toHaveBeenCalled();
	});

	it('notifies when the derived value changes', () => {
		const state = new State(1);
		const observer = vi.fn();
		select(state, (n) => n * 10).subscribe(observer, { immediate: false });
		state.set(2);
		expect(observer).toHaveBeenCalledExactlyOnceWith(20);
	});

	it('does not notify when the derived value is equal', () => {
		const state = new State({ type: 'a', n: 1 });
		const observer = vi.fn();
		select(state, (value) => value.type).subscribe(observer, { immediate: false });
		state.set({ type: 'a', n: 2 });
		expect(observer).not.toHaveBeenCalled();
	});

	it('uses a custom equality function', () => {
		const state = new State([1, 2]);
		const observer = vi.fn();
		select(state, (items) => [...items], shallowArrayEqual).subscribe(observer, { immediate: false });
		state.set([1, 2]);
		expect(observer).not.toHaveBeenCalled();
		state.set([1, 3]);
		expect(observer).toHaveBeenCalledExactlyOnceWith([1, 3]);
	});

	it('stops following the source after unsubscribe', () => {
		const state = new State(1);
		const observer = vi.fn();
		const unsubscribe = select(state, (n) => n).subscribe(observer, { immediate: false });
		unsubscribe();
		state.set(2);
		expect(observer).not.toHaveBeenCalled();
	});
});
