export type Observer<T> = (value: T) => void;
export type Unsubscribe = () => void;

export interface SubscribeOptions {
	/** Call the observer straight away with the current value. Default: true. */
	immediate?: boolean;
}

/**
 * A small observable value: the one reactive primitive in the core.
 * It always has a current value, and it only notifies when that value changes.
 */
export class State<T> {
	#value: T;
	readonly #observers = new Set<Observer<T>>();

	constructor(initial: T) {
		this.#value = initial;
	}

	get(): T {
		return this.#value;
	}

	set(next: T): void {
		if (Object.is(next, this.#value)) return;
		this.#value = next;
		for (const observer of [...this.#observers]) {
			// An observer may unsubscribe another one while we notify.
			if (this.#observers.has(observer)) observer(next);
		}
	}

	subscribe(observer: Observer<T>, { immediate = true }: SubscribeOptions = {}): Unsubscribe {
		this.#observers.add(observer);
		if (immediate) observer(this.#value);
		return () => {
			this.#observers.delete(observer);
		};
	}
}
