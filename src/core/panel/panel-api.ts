import { consumeOnce } from '../context/consume-once.ts';
import type { GwPanelManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { GW_PANEL_MANAGER_CONTEXT } from '../shell/panel-manager.ts';
import type { GwOverlayHandle } from '../shell/overlay.ts';

/** What the panel manager sets on a panel element as `.panel`. */
export interface GwPanelContext {
	/** Close this panel. */
	close(): void;
}

type PanelElement = HTMLElement & { manifest?: GwPanelManifest; panel?: GwPanelContext };

/**
 * Open the `panel` extension with this alias, docked on the right. One panel is open at a time:
 * another one closes. The panel element gets `.manifest` and `.panel`.
 * It rejects when `host` is outside the app, there is no such panel, or its element cannot load.
 */
export async function openPanel(host: HTMLElement, alias: string): Promise<GwOverlayHandle<void>> {
	const registry = consumeOnce(host, GW_EXTENSION_REGISTRY_CONTEXT);
	const panels = consumeOnce(host, GW_PANEL_MANAGER_CONTEXT);

	const manifest = registry.get<GwPanelManifest>(alias);
	if (manifest?.type !== 'panel') throw new Error(`There is no panel "${alias}".`);
	await manifest.element?.();

	const element = document.createElement(manifest.elementName) as PanelElement;
	element.manifest = manifest;
	const handle = panels.open<void>(element);
	element.panel = { close: () => handle.close() };
	return handle;
}

/** Close the open panel, if any. */
export function closePanel(host: HTMLElement): void {
	consumeOnce(host, GW_PANEL_MANAGER_CONTEXT).current.get()?.close();
}

/** Open the panel, or close it when it is the one that is open. */
export async function togglePanel(host: HTMLElement, alias: string): Promise<void> {
	const open = consumeOnce(host, GW_PANEL_MANAGER_CONTEXT).current.get()?.element as PanelElement | undefined;
	if (open?.manifest?.alias === alias) closePanel(host);
	else await openPanel(host, alias);
}
