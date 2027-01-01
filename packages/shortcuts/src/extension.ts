import type { GwAnyManifest } from '@gewrit/core';

/** A dialog that lists the keyboard shortcuts: every `keybinding` extension, by command. */
export const name = 'Keyboard shortcuts';

export const extensions: GwAnyManifest[] = [
	{
		type: 'modal',
		alias: 'Gw.Modal.Shortcuts',
		name: 'Keyboard shortcuts',
		meta: { label: '#shortcuts_title' },
		elementName: 'gw-shortcuts-modal',
		element: () => import('./shortcuts-modal.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Shortcuts.Show',
		name: 'Keyboard shortcuts',
		meta: { label: '#shortcuts_title', icon: 'keyboard' },
		api: () => import('./show-command.ts'),
	},
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Shortcuts.Show',
		name: 'Mod+K Mod+S',
		meta: { key: 'Mod+K Mod+S', command: 'Gw.Command.Shortcuts.Show' },
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Shortcuts',
		name: 'Keyboard shortcuts icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Shortcuts.En',
		name: 'Keyboard shortcuts (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
