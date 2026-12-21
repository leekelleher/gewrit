import { State } from '../state/state.ts';

/** What the manager returns when it opens a modal, or a notification. */
export interface GwOverlayHandle<R = unknown> {
	/** Close it. A value can be passed to the code that opened it. Closing twice does nothing. */
	close(value?: R): void;
	/** Settles when it closes, with the value given to `close()`. */
	readonly closed: Promise<R | undefined>;
}

/** What every entry of an overlay list has. */
export interface GwOverlayEntry {
	readonly id: number;
	close(value?: unknown): void;
}

/** A promise with its resolver, for `closed`. */
export function deferred<R>(): { promise: Promise<R | undefined>; resolve: (value?: R) => void } {
	let resolve!: (value?: R) => void;
	const promise = new Promise<R | undefined>((r) => (resolve = r));
	return { promise, resolve };
}

/**
 * The entries of the modals, or of the notifications, oldest first. `open()` adds one, and gives back a handle that
 * closes it. The hosts follow `entries`.
 */
export class GwOverlayList<E extends GwOverlayEntry> {
	readonly entries = new State<readonly E[]>([]);
	#nextId = 0;

	/** Add an entry with these fields. `onClose` runs once, when the entry closes. */
	open<R = unknown>(fields: Omit<E, 'id' | 'close'>, onClose?: () => void): GwOverlayHandle<R> {
		const { promise, resolve } = deferred<R>();
		const entry = {
			...fields,
			id: ++this.#nextId,
			close: (value?: unknown) => {
				if (!this.entries.get().includes(entry)) return;
				onClose?.();
				this.entries.set(this.entries.get().filter((other) => other !== entry));
				resolve(value as R | undefined);
			},
		} as E;
		this.entries.set([...this.entries.get(), entry]);
		return { close: entry.close, closed: promise };
	}
}
