import { createGwContext } from '../context/context.ts';
import { State } from '../state/state.ts';
import { deferred } from './overlay.ts';
import type { GwOverlayHandle } from './overlay.ts';

export interface GwPanelEntry {
	readonly element: HTMLElement;
	close(value?: unknown): void;
}

/** Holds the open panel. One panel is open at a time: opening another one closes the first. */
export class GwPanelManager {
	readonly current = new State<GwPanelEntry | undefined>(undefined);

	open<R = unknown>(element: HTMLElement): GwOverlayHandle<R> {
		this.current.get()?.close();
		const { promise, resolve } = deferred<R>();
		const entry: GwPanelEntry = {
			element,
			close: (value) => {
				if (this.current.get() !== entry) return;
				this.current.set(undefined);
				resolve(value as R | undefined);
			},
		};
		this.current.set(entry);
		return { close: entry.close, closed: promise };
	}
}

export const GW_PANEL_MANAGER_CONTEXT = createGwContext<GwPanelManager>('Gw.Context.PanelManager');
