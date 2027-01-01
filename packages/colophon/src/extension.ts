import type { GwAnyManifest } from '@gewrit/core';

/** The "About Gewrit" dialog: the version, the links, and the registered extensions by package. It only reads. */
export const name = 'Colophon';

export const extensions: GwAnyManifest[] = [
	{
		type: 'modal',
		alias: 'Gw.Modal.Colophon',
		name: 'About Gewrit',
		meta: { label: '#colophon_title' },
		elementName: 'gw-colophon-modal',
		element: () => import('./colophon-modal.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Colophon.Show',
		name: 'About Gewrit',
		meta: { label: '#colophon_title', icon: 'info' },
		api: () => import('./show-command.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Colophon',
		name: 'Colophon icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Colophon.En',
		name: 'Colophon (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
