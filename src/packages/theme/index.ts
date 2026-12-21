import type { GwAnyManifest } from '@gewrit/core';

/** Light and dark mode. The choice is kept in the browser, as the setting `theme.scheme`. */
export const name = 'Theme';

export const extensions: GwAnyManifest[] = [
	{
		type: 'setting',
		alias: 'Gw.Setting.Theme.Scheme',
		name: 'Colour scheme',
		meta: {
			key: 'theme.scheme',
			valueType: 'string',
			default: 'system',
			scope: 'user',
			options: ['system', 'light', 'dark'],
		},
	},
	{
		// Applies the scheme before the page shows, so it does not flash the system's scheme first.
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Theme',
		name: 'Apply the colour scheme',
		api: () => import('./entry-point.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Theme.Toggle',
		name: 'Toggle dark mode',
		meta: { label: '#theme_toggle', icon: 'moon' },
		api: () => import('./toggle-command.ts'),
	},
	{
		type: 'toolbarItem',
		alias: 'Gw.ToolbarItem.Theme.Toggle',
		name: 'Toggle dark mode',
		meta: { command: 'Gw.Command.Theme.Toggle' },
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
