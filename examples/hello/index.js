// A Gewrit extension package: a plain ES module that anyone can host at a URL.
// List that URL in `gewrit.config.json` (`{ "packages": ["https://example.com/hello/index.js"] }`).
// '@gewrit/core' is a bare import: the page's import map points it at the running core.
import { peek } from '@gewrit/core';

/** The name of the package. */
export const name = 'Hello';

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		// A command is something to do. Its code loads the first time it runs.
		// `meta.label` and `meta.icon` are how the command shows up in the command palette (Ctrl+Shift+P), and anywhere else.
		type: 'command',
		alias: 'Hello.Command.Greet',
		name: 'Greet',
		meta: { label: 'Say hello', icon: 'hand' },
		api: async () => ({
			default: {
				execute: ({ host }) => {
					peek(host, { message: 'Hello from a URL', color: 'positive' });
				},
			},
		}),
	},
	{
		// An extra: a toolbar button for the command. It uses the label and the icon of the command.
		type: 'toolbarItem',
		alias: 'Hello.ToolbarItem.Greet',
		name: 'Greet',
		weight: 10,
		meta: { command: 'Hello.Command.Greet' },
	},
	{
		// A shortcut for the same command. `Mod` is Ctrl, or Cmd on macOS.
		type: 'keybinding',
		alias: 'Hello.Keybinding.Greet',
		name: 'Greet',
		meta: { key: 'Mod+Shift+H', command: 'Hello.Command.Greet' },
	},
	{
		// The icon for the button: a name that maps to SVG.
		type: 'icons',
		alias: 'Hello.Icons',
		name: 'Hello icons',
		icons: async () => ({
			default: {
				hand: '<svg viewBox="0 0 24 24"><path d="M12 2a2 2 0 0 1 2 2v6h1V5a2 2 0 1 1 4 0v9a8 8 0 0 1-8 8h-1a8 8 0 0 1-6.9-4L3 13.5a2 2 0 0 1 3.4-2L8 13V6a2 2 0 1 1 4 0z"/></svg>',
			},
		}),
	},
];
