import type { GwAnyManifest } from '@gewrit/core';

/** Light and dark mode. The choice is kept in the browser. */
export const name = 'Theme';

export const extensions: GwAnyManifest[] = [
	{
		type: 'command',
		alias: 'Gw.Command.Theme.Toggle',
		name: 'Toggle dark mode',
		api: () => import('./toggle-command.ts'),
	},
	{
		type: 'toolbarItem',
		alias: 'Gw.ToolbarItem.Theme.Toggle',
		name: 'Toggle dark mode',
		elementName: 'gw-theme-toggle',
		element: () => import('./theme-toggle.element.ts'),
		meta: { command: 'Gw.Command.Theme.Toggle', label: '#theme_toggle', icon: 'moon' },
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Theme',
		name: 'Theme icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Theme.En',
		name: 'Theme (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
