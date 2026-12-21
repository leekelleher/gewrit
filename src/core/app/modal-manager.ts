import { createGwContext } from '../context/context.ts';
import { State } from '../state/state.ts';
import { deferred } from './overlay.ts';
import type { GwOverlayHandle } from './overlay.ts';

/** `dialog` is centred. `top` is centred across, near the top. `drawer` is full height, on the right. */
export type GwModalLayout = 'dialog' | 'top' | 'drawer';

export interface GwModalOptions {
	layout?: GwModalLayout;
	/** A click outside the modal closes it, as Escape does. Default: false. */
	lightDismiss?: boolean;
}

export interface GwModalEntry {
	readonly id: number;
	readonly element: HTMLElement;
	readonly layout: GwModalLayout;
	readonly lightDismiss: boolean;
	close(value?: unknown): void;
}

/** Holds the open modals. Modals stack: the last one opened is on top. */
export class GwModalManager {
	readonly entries = new State<readonly GwModalEntry[]>([]);
	#nextId = 0;

	open<R = unknown>(
		element: HTMLElement,
		{ layout = 'dialog', lightDismiss = false }: GwModalOptions = {},
	): GwOverlayHandle<R> {
		const { promise, resolve } = deferred<R>();
		const entry: GwModalEntry = {
			id: ++this.#nextId,
			element,
			layout,
			lightDismiss,
			close: (value) => {
				if (!this.entries.get().includes(entry)) return;
				this.entries.set(this.entries.get().filter((other) => other !== entry));
				resolve(value as R | undefined);
			},
		};
		this.entries.set([...this.entries.get(), entry]);
		return { close: entry.close, closed: promise };
	}
}

export const GW_MODAL_MANAGER_CONTEXT = createGwContext<GwModalManager>('Gw.Context.ModalManager');
