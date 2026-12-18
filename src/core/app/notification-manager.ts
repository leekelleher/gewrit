import { createGwContext } from '../context/context.ts';
import { State } from '../state/state.ts';
import { deferred } from './overlay.ts';
import type { GwOverlayHandle } from './overlay.ts';

export interface GwNotificationOptions {
	/** Close after this many milliseconds. Without it, the notification stays until it is closed. */
	duration?: number;
}

export interface GwNotificationEntry {
	readonly id: number;
	readonly element: HTMLElement;
	close(): void;
}

/** Holds the notifications, oldest first. */
export class GwNotificationManager {
	readonly entries = new State<readonly GwNotificationEntry[]>([]);
	#nextId = 0;

	add(element: HTMLElement, { duration }: GwNotificationOptions = {}): GwOverlayHandle<void> {
		const { promise, resolve } = deferred<void>();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const entry: GwNotificationEntry = {
			id: ++this.#nextId,
			element,
			close: () => {
				if (!this.entries.get().includes(entry)) return;
				clearTimeout(timer);
				this.entries.set(this.entries.get().filter((other) => other !== entry));
				resolve();
			},
		};
		this.entries.set([...this.entries.get(), entry]);
		if (duration !== undefined) timer = setTimeout(entry.close, duration);
		return { close: entry.close, closed: promise };
	}
}

export const GW_NOTIFICATION_MANAGER_CONTEXT = createGwContext<GwNotificationManager>('Gw.Context.NotificationManager');
