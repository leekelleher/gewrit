import { consumeOnce } from '../context/consume-once.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT } from './notification-manager.ts';
import type { GwNotificationManager } from './notification-manager.ts';
import type { GwOverlayHandle } from '../app/overlay.ts';
import { GwNotificationElement } from './notification.element.ts';
import type { GwNotificationColor } from './notification.element.ts';

/** `message` and `headline` are text, or a term key that starts with `#` (`#doc_saved`). */
export interface GwNotificationData {
	message: string;
	headline?: string;
	/** Default: `default`. */
	color?: GwNotificationColor;
}

/** How long a `peek()` message stays, in milliseconds. */
export const PEEK_DURATION = 4000;

/** Show a notification in a manager that the caller already has. `stay()` finds the manager from an element. */
export function showNotification(
	notifications: GwNotificationManager,
	data: GwNotificationData,
): GwOverlayHandle<void> {
	const element = new GwNotificationElement();
	element.message = data.message;
	element.headline = data.headline;
	if (data.color) element.color = data.color;
	const handle = notifications.open(element);
	element.addEventListener('close', () => handle.close());
	return handle;
}

/**
 * Show a short message in the status of the footer. It goes by itself after a few seconds, and the next one replaces
 * it. Returns a handle to close it sooner. The headline is not shown: use `stay()` for a message that needs more.
 */
export function peek(host: HTMLElement, data: GwNotificationData): GwOverlayHandle<void> {
	return consumeOnce(host, GW_NOTIFICATION_MANAGER_CONTEXT).showStatus(data, PEEK_DURATION);
}

/** Show a notification that stays until the user, or the returned handle, closes it. */
export function stay(host: HTMLElement, data: GwNotificationData): GwOverlayHandle<void> {
	return showNotification(consumeOnce(host, GW_NOTIFICATION_MANAGER_CONTEXT), data);
}
