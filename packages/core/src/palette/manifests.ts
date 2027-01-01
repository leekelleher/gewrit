import type { GwAnyManifest, GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import { openCommands } from './open-palette.ts';

/** The command that opens (and closes) the palette with the commands. */
export const PALETTE_COMMAND = 'Gw.Command.Palette.Commands';

const keybinding = (alias: string, key: string): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Palette.${alias}`,
	name: key,
	meta: { key, command: PALETTE_COMMAND },
});

/**
 * The command palette: the entry point of the app. It lists the commands (`>`). Any package adds rows, and modes,
 * with a `paletteSource`. The core registers these manifests like its own others.
 */
export const paletteManifests: GwAnyManifest[] = [
	{
		type: 'modal',
		alias: 'Gw.Modal.Palette',
		name: 'Command palette',
		meta: { label: '#gw_palette_commands' },
		elementName: 'gw-command-palette',
		element: () => import('./palette.element.ts'),
	},
	{
		type: 'command',
		alias: PALETTE_COMMAND,
		name: 'Command palette',
		meta: { label: '#gw_palette_commands', icon: 'command-palette' },
		api: async () => ({ default: openCommands }),
	},
	keybinding('Commands', 'Mod+Shift+P'),
	// F1 is for the browsers that keep Ctrl+Shift+P for themselves.
	keybinding('CommandsF1', 'F1'),
	{
		type: 'toolbarItem',
		alias: 'Gw.ToolbarItem.Palette',
		name: 'Command palette',
		meta: { command: PALETTE_COMMAND },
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
];
