import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Commands that change the text of the document. */
export const name = 'Text transform';

interface Tool {
	/** The end of the aliases: `Gw.Command.TextTransform.<alias>`. */
	alias: string;
	title: string;
	/** The term for the label of the command, and the export of `commands.ts` to run. */
	term: string;
	command: keyof typeof commands;
	icon: string;
	/** A shortcut. It works in the editor only. */
	key?: string;
}

const tools: Tool[] = [
	{
		alias: 'UpperCase',
		title: 'Convert to UPPER CASE',
		term: '#text_transform_upper_case',
		command: 'upperCase',
		icon: 'case-upper',
		key: 'Mod+Shift+U',
	},
	{
		alias: 'LowerCase',
		title: 'Convert to lower case',
		term: '#text_transform_lower_case',
		command: 'lowerCase',
		icon: 'case-lower',
		key: 'Mod+U',
	},
	{
		alias: 'EncodeBase64',
		title: 'Encode to Base64',
		term: '#text_transform_encode_base64',
		command: 'encodeBase64',
		icon: 'lock',
	},
	{
		alias: 'DecodeBase64',
		title: 'Decode from Base64',
		term: '#text_transform_decode_base64',
		command: 'decodeBase64',
		icon: 'unlock',
	},
	{
		alias: 'SortLines',
		title: 'Sort lines',
		term: '#text_transform_sort_lines',
		command: 'sortLines',
		icon: 'sort',
	},
	{
		alias: 'ShuffleLines',
		title: 'Shuffle lines',
		term: '#text_transform_shuffle_lines',
		command: 'shuffleLines',
		icon: 'shuffle',
	},
];

const command = ({ alias, title, term, command, icon }: Tool): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.TextTransform.${alias}`,
	name: title,
	conditions: [{ alias: 'Gw.Condition.TextInputAvailable' }],
	group: 'Gw.Group.TextTransform',
	meta: { label: term, icon },
	api: async () => ({ default: commands[command] }),
});

/** Shortcuts, in the editor only. */
const keybinding = ({ alias, key }: Tool): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.TextTransform.${alias}`,
	name: key!,
	conditions: [{ alias: 'Gw.Condition.TextInputFocused' }],
	meta: { key: key!, command: `Gw.Command.TextTransform.${alias}` },
});

export const extensions: GwAnyManifest[] = [
	{ type: 'group', alias: 'Gw.Group.TextTransform', name: 'Transform', meta: { label: '#text_transform_group' } },
	...tools.map(command),
	...tools.filter((tool) => tool.key).map(keybinding),
	{
		type: 'icons',
		alias: 'Gw.Icons.TextTransform',
		name: 'Text transform icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.TextTransform.En',
		name: 'Text transform (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
