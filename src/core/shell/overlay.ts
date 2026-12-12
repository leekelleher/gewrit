/** What the manager returns when it opens a modal or a panel, or adds a notification. */
export interface GwOverlayHandle<R = unknown> {
	/** Close it. A value can be passed to the code that opened it. Closing twice does nothing. */
	close(value?: R): void;
	/** Settles when it closes, with the value given to `close()`. */
	readonly closed: Promise<R | undefined>;
}

/** A promise with its resolver, for `closed`. */
export function deferred<R>(): { promise: Promise<R | undefined>; resolve: (value?: R) => void } {
	let resolve!: (value?: R) => void;
	const promise = new Promise<R | undefined>((r) => (resolve = r));
	return { promise, resolve };
}
