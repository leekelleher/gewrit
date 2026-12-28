import { createGwContext } from '../context/context.ts';
import { GwOverlayList } from '../app/overlay.ts';
import type { GwOverlayEntry, GwOverlayHandle } from '../app/overlay.ts';

/** `dialog` is centred. `top` is centred across, near the top. */
export type GwModalLayout = 'dialog' | 'top';

export interface GwModalOptions {
	/** Default: `dialog`. */
	layout?: GwModalLayout;
	/** A click outside the modal closes it, as Escape does. Default: false. */
	lightDismiss?: boolean;
}

export interface GwModalEntry extends GwOverlayEntry {
	readonly element: HTMLElement;
	readonly layout: GwModalLayout;
	readonly lightDismiss: boolean;
}

/** Holds the open modals. Modals stack: the last one opened is on top. */
export class GwModalManager {
	readonly #list = new GwOverlayList<GwModalEntry>();

	get entries() {
		return this.#list.entries;
	}

	open<R = unknown>(
		element: HTMLElement,
		{ layout = 'dialog', lightDismiss = false }: GwModalOptions = {},
	): GwOverlayHandle<R> {
		return this.#list.open<R>({ element, layout, lightDismiss });
	}
}

export const GW_MODAL_MANAGER_CONTEXT = createGwContext<GwModalManager>('Gw.Context.ModalManager');
