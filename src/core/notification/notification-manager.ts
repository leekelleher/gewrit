import { createGwContext } from '../context/context.ts';
import { GwOverlayList } from '../app/overlay.ts';
import type { GwOverlayEntry, GwOverlayHandle } from '../app/overlay.ts';

export interface GwNotificationOptions {
	/** Close after this many milliseconds. Without it, the notification stays until it is closed. */
	duration?: number;
}

export interface GwNotificationEntry extends GwOverlayEntry {
	readonly element: HTMLElement;
}

/** Holds the notifications, oldest first. */
export class GwNotificationManager {
	readonly #list = new GwOverlayList<GwNotificationEntry>();

	get entries() {
		return this.#list.entries;
	}

	open(element: HTMLElement, { duration }: GwNotificationOptions = {}): GwOverlayHandle<void> {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const handle = this.#list.open<void>({ element }, () => clearTimeout(timer));
		if (duration !== undefined) timer = setTimeout(handle.close, duration);
		return handle;
	}
}

export const GW_NOTIFICATION_MANAGER_CONTEXT = createGwContext<GwNotificationManager>('Gw.Context.NotificationManager');
