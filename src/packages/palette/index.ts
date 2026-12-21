import type { GwAnyManifest, GwKeybindingManifest } from '@gewrit/core';

/** The command palette: a filterable list of the commands, and of the documents. Any package adds rows with `paletteSource`. */
export const name = 'Palette';

const keybinding = (alias: string, key: string, command: string): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Palette.${alias}`,
	name: key,
	meta: { key, command },
});

export const extensions: GwAnyManifest[] = [
	{
		type: 'modal',
		alias: 'Gw.Modal.Palette',
		name: 'Command palette',
		elementName: 'gw-command-palette',
		element: () => import('./palette.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Palette.Commands',
		name: 'Command palette',
		meta: { label: '#palette_commands', icon: 'command-palette' },
		api: async () => ({ default: (await import('./commands.ts')).openCommands }),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Palette.Documents',
		name: 'Open document',
		meta: { label: '#palette_documents', icon: 'search' },
		api: async () => ({ default: (await import('./commands.ts')).openDocuments }),
	},
	// F1 is for the browsers that keep Ctrl+Shift+P for themselves.
	keybinding('Commands', 'Mod+Shift+P', 'Gw.Command.Palette.Commands'),
	keybinding('CommandsF1', 'F1', 'Gw.Command.Palette.Commands'),
	keybinding('Documents', 'Mod+P', 'Gw.Command.Palette.Documents'),
	{
		type: 'toolbarItem',
		alias: 'Gw.ToolbarItem.Palette',
		name: 'Command palette',
		meta: { command: 'Gw.Command.Palette.Commands' },
	},
	{
		type: 'paletteSource',
		alias: 'Gw.PaletteSource.Commands',
		name: 'Commands',
		meta: { prefix: '>' },
		api: () => import('./commands-source.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Palette',
		name: 'Palette icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Palette.En',
		name: 'Palette (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
