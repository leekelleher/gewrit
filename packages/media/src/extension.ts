import type { GwAnyManifest } from '@gewrit/core';
import { mediaLibrary } from './commands.ts';
import { MEDIA_PANEL } from './token.ts';

/** The images of the site: a panel to browse, upload and insert them, and paste and drop into the text. */
export const name = 'Media';

export const extensions: GwAnyManifest[] = [
	{
		type: 'context',
		alias: 'Gw.Context.Media',
		name: 'Media',
		api: () => import('./media.context.ts'),
	},
	{
		type: 'panel',
		alias: MEDIA_PANEL,
		name: 'Media library',
		meta: { label: '#media_library' },
		elementName: 'gw-media-panel',
		element: () => import('./media-panel.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Media.Library',
		name: 'Media library',
		meta: { label: '#media_library', icon: 'image' },
		api: async () => ({ default: mediaLibrary }),
	},
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Media.Library',
		name: 'Mod+K I',
		conditions: [{ alias: 'Gw.Condition.TextInputFocused' }],
		meta: { key: 'Mod+K I', command: 'Gw.Command.Media.Library' },
	},
	{
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Media.PasteDrop',
		name: 'Paste and drop images',
		api: () => import('./paste-drop.entry.ts'),
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.Media.Url',
		name: 'Media server URL',
		// The site owner sets it in gewrit.config.json: a path of the same site, relative to the page.
		meta: { key: 'media.url', valueType: 'string', default: 'media/', scope: 'site' },
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Media',
		name: 'Media icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Media.En',
		name: 'Media (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
