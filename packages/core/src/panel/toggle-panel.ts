import { consumeOnce } from '../context/consume-once.ts';
import type { GwPanelManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { GW_PANEL_MANAGER_CONTEXT } from './panel-manager.ts';
import type { GwPanelEntry } from './panel-manager.ts';

/** What a panel element gets as `.panel`. */
export interface GwPanelHandle {
	/** Close this panel. */
	close(): void;
}

/**
 * Open the `panel` extension with this alias beside the workspace, or close it when it is the one that is open.
 * One panel is open at a time: another one replaces it. The panel element gets `.manifest` and `.panel`.
 * It rejects when `host` is outside the app, there is no such panel, or its element cannot load.
 */
export async function togglePanel(host: HTMLElement, alias: string): Promise<void> {
	const registry = consumeOnce(host, GW_EXTENSION_REGISTRY_CONTEXT);
	const panels = consumeOnce(host, GW_PANEL_MANAGER_CONTEXT);
	if (panels.current.get()?.alias === alias) return panels.close();

	const manifest = registry.get<GwPanelManifest>(alias);
	if (manifest?.type !== 'panel') throw new Error(`There is no panel "${alias}".`);
	await manifest.element?.();

	const element = document.createElement(manifest.elementName) as HTMLElement & {
		manifest?: GwPanelManifest;
		panel?: GwPanelHandle;
	};
	const entry: GwPanelEntry = { alias, label: manifest.meta?.label ?? manifest.name, element };
	element.manifest = manifest;
	element.panel = { close: () => panels.close(entry) };
	panels.current.set(entry);
}
