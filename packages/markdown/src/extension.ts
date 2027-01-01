import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Markdown editing: bold, italic, code and links, headings, lists and quotes, indent, and lists that continue. They work on any editor engine. */
export const name = 'Markdown';

type CommandName = keyof typeof commands;

/**
 * The commands are small, so they load with the package. A command that edits text on Enter has to finish
 * before the next key press: a download in between would put the next characters in the wrong place.
 */
const command = (
	alias: string,
	title: string,
	exportName: CommandName,
	label: string,
	icon: string,
): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Markdown.${alias}`,
	name: title,
	conditions: [{ alias: 'Gw.Condition.TextInputAvailable' }],
	group: 'Gw.Group.Markdown',
	meta: { label, icon },
	api: async () => ({ default: commands[exportName] }),
});

/** The condition keeps the keys away from the toolbar and the modals. */
const keybinding = (alias: string, key: string, commandAlias: string): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Markdown.${alias}`,
	name: key,
	conditions: [{ alias: 'Gw.Condition.TextInputFocused' }],
	meta: { key, command: `Gw.Command.Markdown.${commandAlias}` },
});

export const extensions: GwAnyManifest[] = [
	{ type: 'group', alias: 'Gw.Group.Markdown', name: 'Markdown', meta: { label: '#markdown_group' } },
	command('Bold', 'Bold', 'bold', '#markdown_bold', 'bold'),
	command('Italic', 'Italic', 'italic', '#markdown_italic', 'italic'),
	command('Code', 'Code', 'code', '#markdown_code', 'code'),
	command('Link', 'Insert link', 'link', '#markdown_link', 'link'),
	command('Heading', 'Heading', 'heading', '#markdown_heading', 'heading'),
	command('UnorderedList', 'Unordered list', 'unorderedList', '#markdown_unordered_list', 'list'),
	command('OrderedList', 'Ordered list', 'orderedList', '#markdown_ordered_list', 'list-ordered'),
	command('Quote', 'Quote', 'quote', '#markdown_quote', 'text-quote'),
	command('Indent', 'Indent line', 'indent', '#markdown_indent', 'indent'),
	command('Unindent', 'Unindent line', 'unindent', '#markdown_unindent', 'unindent'),
	command('Enter', 'New line', 'enter', '#markdown_enter', 'enter'),
	keybinding('Bold', 'Mod+B', 'Bold'),
	keybinding('Italic', 'Mod+I', 'Italic'),
	keybinding('Code', 'Mod+E', 'Code'),
	keybinding('Link', 'Mod+K L', 'Link'),
	keybinding('Heading', 'Mod+K H', 'Heading'),
	keybinding('UnorderedList', 'Mod+K 8', 'UnorderedList'),
	keybinding('OrderedList', 'Mod+K 7', 'OrderedList'),
	keybinding('Quote', 'Mod+K .', 'Quote'),
	keybinding('Indent', 'Mod+]', 'Indent'),
	keybinding('Unindent', 'Mod+[', 'Unindent'),
	// Some layouts have no [ and ] without AltGr. The arrows are on all of them.
	keybinding('IndentArrow', 'Mod+K ArrowRight', 'Indent'),
	keybinding('UnindentArrow', 'Mod+K ArrowLeft', 'Unindent'),
	keybinding('Enter', 'Enter', 'Enter'),
	{
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Markdown.PasteLink',
		name: 'Paste a link',
		api: () => import('./paste-link.entry.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Markdown',
		name: 'Markdown icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Markdown.En',
		name: 'Markdown (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
