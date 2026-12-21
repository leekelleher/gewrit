import type { GwAnyManifest } from '@gewrit/core';

/** A toolbar button that opens a menu panel. Any package adds entries to it with `menuItem`. */
export const name = 'Menu';

export const extensions: GwAnyManifest[] = [
	{
		type: 'panel',
		alias: 'Gw.Panel.Menu',
		name: 'Menu',
		elementName: 'gw-menu-panel',
		element: () => import('./menu-panel.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Menu.Toggle',
		name: 'Toggle the menu',
		meta: { label: '#menu_title', icon: 'menu' },
		api: () => import('./toggle-command.ts'),
	},
	{
		type: 'toolbarItem',
		alias: 'Gw.ToolbarItem.Menu',
		name: 'Menu',
		meta: { command: 'Gw.Command.Menu.Toggle' },
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Menu',
		name: 'Menu icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Menu.En',
		name: 'Menu (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
