import { describe, expect, it, vi } from 'vitest';
import { State } from './state.ts';

describe('State', () => {
	it('holds a current value', () => {
		const state = new State(1);
		expect(state.get()).toBe(1);
		state.set(2);
		expect(state.get()).toBe(2);
	});

	it('calls a new observer straight away by default', () => {
		const observer = vi.fn();
		new State('a').subscribe(observer);
		expect(observer).toHaveBeenCalledExactlyOnceWith('a');
	});

	it('can skip the first call with immediate: false', () => {
		const state = new State('a');
		const observer = vi.fn();
		state.subscribe(observer, { immediate: false });
		expect(observer).not.toHaveBeenCalled();
		state.set('b');
		expect(observer).toHaveBeenCalledExactlyOnceWith('b');
	});

	it('does not notify when the value is unchanged', () => {
		const state = new State(1);
		const observer = vi.fn();
		state.subscribe(observer, { immediate: false });
		state.set(1);
		expect(observer).not.toHaveBeenCalled();
	});

	it('stops notifying after unsubscribe', () => {
		const state = new State(1);
		const observer = vi.fn();
		const unsubscribe = state.subscribe(observer, { immediate: false });
		unsubscribe();
		state.set(2);
		expect(observer).not.toHaveBeenCalled();
	});

	it('does not call an observer that another observer removed during notification', () => {
		const state = new State(0);
		const second = vi.fn();
		let unsubscribeSecond = () => {};
		state.subscribe(() => unsubscribeSecond(), { immediate: false });
		unsubscribeSecond = state.subscribe(second, { immediate: false });
		state.set(1);
		expect(second).not.toHaveBeenCalled();
	});
});
