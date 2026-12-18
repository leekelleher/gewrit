import type { GwAnyManifest, GwCommandManifest, GwKeybindingManifest } from '@gewrit/core';
import * as commands from './commands.ts';

/** Markdown editing: bold and italic, indent, and lists that continue. They work on any editor engine. */
export const name = 'Markdown';

type CommandName = keyof typeof commands;

/**
 * The commands are small, so they load with the package. A command that edits text on Enter or Tab has to finish
 * before the next key press: a download in between would put the next characters in the wrong place.
 */
const command = (alias: string, title: string, exportName: CommandName): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Markdown.${alias}`,
	name: title,
	api: async () => ({ default: commands[exportName] }),
});

/** The condition keeps the keys away from the toolbar and the modals. */
const keybinding = (alias: string, key: string, commandAlias: string): GwKeybindingManifest => ({
	type: 'keybinding',
	alias: `Gw.Keybinding.Markdown.${alias}`,
	name: key,
	conditions: [{ alias: 'Gw.Condition.EditorFocused' }],
	meta: { key, command: `Gw.Command.Markdown.${commandAlias}` },
});

export const extensions: GwAnyManifest[] = [
	command('Bold', 'Bold', 'bold'),
	command('Italic', 'Italic', 'italic'),
	command('Indent', 'Indent line', 'indent'),
	command('Unindent', 'Unindent line', 'unindent'),
	command('Tab', 'Insert indent', 'tab'),
	command('Enter', 'New line', 'enter'),
	keybinding('Bold', 'Mod+B', 'Bold'),
	keybinding('Italic', 'Mod+I', 'Italic'),
	keybinding('Indent', 'Mod+]', 'Indent'),
	keybinding('Unindent', 'Mod+[', 'Unindent'),
	keybinding('Tab', 'Tab', 'Tab'),
	keybinding('UnindentTab', 'Shift+Tab', 'Unindent'),
	keybinding('Enter', 'Enter', 'Enter'),
];
