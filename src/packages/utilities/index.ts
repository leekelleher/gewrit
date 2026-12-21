import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest, GwMenuItemManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Small commands that put text in the document or change it. Each has an entry in the menu. */
export const name = 'Utilities';

interface Tool {
	/** The end of the aliases: `Gw.Command.Utilities.<alias>`. */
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
		alias: 'InsertDateTime',
		title: 'Insert date and time',
		term: '#utilities_insert_date_time',
		command: 'insertDateTime',
		icon: 'clock',
		key: 'Mod+K D',
	},
	{
		alias: 'InsertUuid',
		title: 'Insert UUID',
		term: '#utilities_insert_uuid',
		command: 'insertUuid',
		icon: 'hash',
		key: 'Mod+K U',
	},
	{
		alias: 'InsertPassword',
		title: 'Insert password',
		term: '#utilities_insert_password',
		command: 'insertPassword',
		icon: 'key',
	},
	{
		alias: 'InsertPassphrase',
		title: 'Insert passphrase',
		term: '#utilities_insert_passphrase',
		command: 'insertPassphrase',
		icon: 'words',
	},
	{
		alias: 'EncodeBase64',
		title: 'Encode to Base64',
		term: '#utilities_encode_base64',
		command: 'encodeBase64',
		icon: 'lock',
	},
	{
		alias: 'DecodeBase64',
		title: 'Decode from Base64',
		term: '#utilities_decode_base64',
		command: 'decodeBase64',
		icon: 'unlock',
	},
	{ alias: 'SortLines', title: 'Sort lines', term: '#utilities_sort_lines', command: 'sortLines', icon: 'sort' },
	{
		alias: 'ShuffleLines',
		title: 'Shuffle lines',
		term: '#utilities_shuffle_lines',
		command: 'shuffleLines',
		icon: 'shuffle',
	},
];

const command = ({ alias, title, term, command, icon }: Tool): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Utilities.${alias}`,
	name: title,
	meta: { label: term, icon },
	api: async () => ({ default: commands[command] }),
});

/** Chords that start with `Mod+K`, in the editor only. */
const keybinding = ({ alias, key }: Tool): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Utilities.${alias}`,
	name: key!,
	conditions: [{ alias: 'Gw.Condition.EditorFocused' }],
	meta: { key: key!, command: `Gw.Command.Utilities.${alias}` },
});

/** An entry in the menu, for the command with the same alias. It takes the label and the icon of the command. */
const menuItem = ({ alias, title }: Tool): GwMenuItemManifest => ({
	type: 'menuItem',
	alias: `Gw.MenuItem.Utilities.${alias}`,
	name: title,
	meta: { command: `Gw.Command.Utilities.${alias}` },
});

export const extensions: GwAnyManifest[] = [
	...tools.map(command),
	...tools.filter((tool) => tool.key).map(keybinding),
	...tools.map(menuItem),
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
		type: 'setting',
		alias: 'Gw.Setting.Utilities.PasswordLength',
		name: 'Password length',
		meta: {
			key: 'utilities.passwordLength',
			valueType: 'number',
			default: 12,
			scope: 'user',
			label: '#utilities_password_length',
		},
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.Utilities.PassphraseWords',
		name: 'Passphrase words',
		meta: {
			key: 'utilities.passphraseWords',
			valueType: 'number',
			default: 6,
			scope: 'user',
			label: '#utilities_passphrase_words',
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
