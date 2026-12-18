import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';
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

export const extensions: GwAnyManifest[] = [
	command('InsertDateTime', 'Insert date and time', 'insertDateTime'),
	command('InsertUuid', 'Insert UUID', 'insertUuid'),
	keybinding('InsertDateTime', 'Mod+K D'),
	keybinding('InsertUuid', 'Mod+K U'),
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
