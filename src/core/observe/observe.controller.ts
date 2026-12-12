import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { Observable } from '../state/observable.ts';
import type { Unsubscribe } from '../state/state.ts';

/**
 * Connect an element to an observable. While the host is connected, the controller follows the source
 * and asks the host to re-render on every change. Read the current value from `.value`.
 *
 * The source may be missing at first (for example, a consumed context that has not arrived yet).
 * Set it later with `observe()`.
 */
export class GwObserveController<T> implements ReactiveController {
	readonly #host: ReactiveControllerHost;
	readonly #callback?: (value: T) => void;
	#source?: Observable<T>;
	#unsubscribe?: Unsubscribe;
	#connected = false;

	constructor(host: ReactiveControllerHost, source?: Observable<T>, callback?: (value: T) => void) {
		this.#host = host;
		this.#source = source;
		this.#callback = callback;
		host.addController(this);
	}

	/** The current value of the source, or `undefined` while there is no source. */
	get value(): T | undefined {
		return this.#source?.get();
	}

	/** Follow another source (or none). The host re-renders straight away. */
	observe(source: Observable<T> | undefined): void {
		this.#source = source;
		if (this.#connected) this.#subscribe();
		this.#host.requestUpdate();
	}

	hostConnected(): void {
		this.#connected = true;
		this.#subscribe();
	}

	hostDisconnected(): void {
		this.#connected = false;
		this.#unsubscribe?.();
		this.#unsubscribe = undefined;
	}

	#subscribe(): void {
		this.#unsubscribe?.();
		this.#unsubscribe = this.#source?.subscribe((value) => {
			this.#callback?.(value);
			this.#host.requestUpdate();
		});
	}
}
