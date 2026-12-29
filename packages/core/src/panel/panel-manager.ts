import { createGwContext } from '../context/context.ts';
import { State } from '../state/state.ts';

export interface GwPanelEntry {
	readonly alias: string;
	/** The title: text, or a term key that starts with `#`. */
	readonly label: string;
	readonly element: HTMLElement;
}

/** Holds the open panel. One panel is open at a time: opening another one replaces it. */
export class GwPanelManager {
	readonly current = new State<GwPanelEntry | undefined>(undefined);

	/** Close the open panel. With an `entry`, only when that one is still open. */
	close(entry?: GwPanelEntry): void {
		if (!entry || this.current.get() === entry) this.current.set(undefined);
	}
}

export const GW_PANEL_MANAGER_CONTEXT = createGwContext<GwPanelManager>('Gw.Context.PanelManager');
