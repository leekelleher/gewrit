import { createGwContext } from '../context/context.ts';
import { GwOverlayList } from '../app/overlay.ts';
import type { GwOverlayEntry, GwOverlayHandle } from '../app/overlay.ts';
import type { GwNotificationData } from './notify.ts';

export interface GwNotificationEntry extends GwOverlayEntry {
	readonly element: HTMLElement;
}

/** The message in the status of the footer. */
export interface GwStatusEntry extends GwOverlayEntry {
	readonly data: GwNotificationData;
}

/**
 * Holds the notifications, oldest first, and the status. A notification stays until it is closed. The status is
 * one short message that closes by itself, and a new one replaces it.
 */
export class GwNotificationManager {
	readonly #list = new GwOverlayList<GwNotificationEntry>();
	readonly #statuses = new GwOverlayList<GwStatusEntry>();
	#status?: GwOverlayHandle<void>;

	get entries() {
		return this.#list.entries;
	}

	/** The status that is shown: none, or one. */
	get statuses() {
		return this.#statuses.entries;
	}

	open(element: HTMLElement): GwOverlayHandle<void> {
		return this.#list.open<void>({ element });
	}

	/** Show `data` as the status for `duration` milliseconds. The status that was shown goes. */
	showStatus(data: GwNotificationData, duration: number): GwOverlayHandle<void> {
		this.#status?.close();
		const handle = this.#statuses.open<void>({ data }, () => clearTimeout(timer));
		const timer = setTimeout(handle.close, duration);
		this.#status = handle;
		return handle;
	}
}

export const GW_NOTIFICATION_MANAGER_CONTEXT = createGwContext<GwNotificationManager>('Gw.Context.NotificationManager');
