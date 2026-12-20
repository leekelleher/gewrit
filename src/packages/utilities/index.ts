import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest, GwMenuItemManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Small commands that put text in the document: the date and time, and a UUID. */
export const name = 'Utilities';

const command = (alias: string, title: string, exportName: keyof typeof commands): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Utilities.${alias}`,
	name: title,
	api: async () => ({ default: commands[exportName] }),
});

/** Chords that start with `Mod+K`, in the editor only. */
const keybinding = (alias: string, key: string): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Utilities.${alias}`,
	name: key,
	conditions: [{ alias: 'Gw.Condition.EditorFocused' }],
	meta: { key, command: `Gw.Command.Utilities.${alias}` },
});

/** An entry in the menu, for the command with the same alias. */
const menuItem = (alias: string, title: string, label: string, icon: string): GwMenuItemManifest => ({
	type: 'menuItem',
	alias: `Gw.MenuItem.Utilities.${alias}`,
	name: title,
	meta: { command: `Gw.Command.Utilities.${alias}`, label, icon },
});

export const extensions: GwAnyManifest[] = [
	command('InsertDateTime', 'Insert date and time', 'insertDateTime'),
	command('InsertUuid', 'Insert UUID', 'insertUuid'),
	keybinding('InsertDateTime', 'Mod+K D'),
	keybinding('InsertUuid', 'Mod+K U'),
	menuItem('InsertDateTime', 'Insert date and time', '#utilities_insert_date_time', 'clock'),
	menuItem('InsertUuid', 'Insert UUID', '#utilities_insert_uuid', 'hash'),
	{
		type: 'icons',
		alias: 'Gw.Icons.Utilities',
		name: 'Utilities icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.Utilities.DateFormat',
		name: 'Date format',
		meta: {
			key: 'utilities.dateFormat',
			valueType: 'string',
			default: 'iso',
			scope: 'user',
			options: ['iso', 'date', 'locale'],
			label: '#utilities_date_format',
		},
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Utilities.En',
		name: 'Utilities (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
