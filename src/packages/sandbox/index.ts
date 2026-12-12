import type { GwElementManifest } from '@gewrit/core';

/**
 * Throwaway extensions that exercise every shell region. Dev only: Phase 4 removes or replaces it.
 * Registered by `src/index.ts` when `DEV` or `VITE_SANDBOX` is set.
 */
export const name = 'Gw.Package.Sandbox';

const button = (action: string, label: string, weight: number): GwElementManifest => ({
	type: 'toolbarItem',
	alias: `Gw.ToolbarItem.Sandbox.${label}`,
	name: `Sandbox: ${label}`,
	weight,
	elementName: 'gw-sandbox-button',
	element: () => import('./sandbox-button.element.ts'),
	meta: { action, label },
});

export const extensions: GwElementManifest[] = [
	{
		type: 'editor',
		alias: 'Gw.Editor.Sandbox',
		name: 'Sandbox editor',
		elementName: 'gw-sandbox-editor',
		element: () => import('./sandbox-editor.element.ts'),
	},
	button('dialog', 'Dialog', 40),
	button('drawer', 'Drawer', 30),
	button('panel', 'Panel', 20),
	button('toast', 'Toast', 10),
];
