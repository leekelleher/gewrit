import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Commands that put new text in the document. */
export const name = 'Text insert';

interface Tool {
	/** The end of the aliases: `Gw.Command.TextInsert.<alias>`. */
	alias: string;
	title: string;
	/** The term for the label of the command, and the export of `commands.ts` to run. */
	term: string;
	command: keyof typeof commands;
	icon: string;
	/** A chord that starts with `Mod+K`. It works in the editor only. */
	key?: string;
}

const tools: Tool[] = [
	{
		alias: 'DateTime',
		title: 'Insert current date and time',
		term: '#text_insert_date_time',
		command: 'insertDateTime',
		icon: 'clock',
		key: 'Mod+K D',
	},
	{
		alias: 'Uuid',
		title: 'Insert generated UUID (GUID)',
		term: '#text_insert_uuid',
		command: 'insertUuid',
		icon: 'hash',
		key: 'Mod+K U',
	},
	{
		alias: 'Password',
		title: 'Insert random password',
		term: '#text_insert_password',
		command: 'insertPassword',
		icon: 'key',
	},
	{
		alias: 'Passphrase',
		title: 'Insert random passphrase',
		term: '#text_insert_passphrase',
		command: 'insertPassphrase',
		icon: 'words',
	},
];

const command = ({ alias, title, term, command, icon }: Tool): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.TextInsert.${alias}`,
	name: title,
	conditions: [{ alias: 'Gw.Condition.TextInputAvailable' }],
	group: 'Gw.Group.TextInsert',
	meta: { label: term, icon },
	api: async () => ({ default: commands[command] }),
});

/** Chords that start with `Mod+K`, in the editor only. */
const keybinding = ({ alias, key }: Tool): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.TextInsert.${alias}`,
	name: key!,
	conditions: [{ alias: 'Gw.Condition.TextInputFocused' }],
	meta: { key: key!, command: `Gw.Command.TextInsert.${alias}` },
});

export const extensions: GwAnyManifest[] = [
	{ type: 'group', alias: 'Gw.Group.TextInsert', name: 'Insert', meta: { label: '#text_insert_group' } },
	...tools.map(command),
	...tools.filter((tool) => tool.key).map(keybinding),
	{
		type: 'icons',
		alias: 'Gw.Icons.TextInsert',
		name: 'Text insert icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.TextInsert.DateFormat',
		name: 'Date format',
		meta: {
			key: 'text-insert.dateFormat',
			valueType: 'string',
			default: 'iso',
			scope: 'user',
			options: ['iso', 'date', 'locale'],
		},
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.TextInsert.PasswordLength',
		name: 'Password length',
		meta: {
			key: 'text-insert.passwordLength',
			valueType: 'number',
			default: 12,
			scope: 'user',
		},
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.TextInsert.PassphraseWords',
		name: 'Passphrase words',
		meta: {
			key: 'text-insert.passphraseWords',
			valueType: 'number',
			default: 6,
			scope: 'user',
		},
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.TextInsert.En',
		name: 'Text insert (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
