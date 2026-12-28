import { State } from './state.ts';
import type { Observer, SubscribeOptions, Unsubscribe } from './state.ts';

/** A read-only view of a value that changes over time. `State<T>` satisfies it. */
export interface Observable<T> {
	get(): T;
	subscribe(observer: Observer<T>, options?: SubscribeOptions): Unsubscribe;
}

/** Compare two arrays element by element with `Object.is`. */
export function shallowArrayEqual<T>(a: readonly T[], b: readonly T[]): boolean {
	return a.length === b.length && a.every((item, index) => Object.is(item, b[index]));
}

/**
 * An observable of `state` that does some work while it has an observer. `start` runs for each subscription, before
 * the observer gets the first value, and returns the function that ends the work.
 */
export function observeWhile<T>(state: State<T>, start: () => Unsubscribe): Observable<T> {
	return {
		get: () => state.get(),
		subscribe(observer, options) {
			const end = start();
			const stop = state.subscribe(observer, options);
			return () => {
				stop();
				end();
			};
		},
	};
}

/**
 * Derive an observable from another one. The result only notifies when `equals` says the derived value changed.
 * It reads the source lazily on `get()`, and it follows the source only while it has observers.
 */
export function select<T, R>(
	source: Observable<T>,
	map: (value: T) => R,
	equals: (a: R, b: R) => boolean = Object.is,
): Observable<R> {
	return {
		get: () => map(source.get()),
		subscribe(observer, { immediate = true } = {}) {
			const derived = new State(map(source.get()));
			const unsubscribe = source.subscribe(
				(value) => {
					const next = map(value);
					if (!equals(derived.get(), next)) derived.set(next);
				},
				{ immediate: false },
			);
			const stop = derived.subscribe(observer, { immediate });
			return () => {
				stop();
				unsubscribe();
			};
		},
	};
}
