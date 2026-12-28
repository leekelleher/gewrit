// A Gewrit extension package: a plain ES module that anyone can host at a URL.
// List that URL in `gewrit.config.json` (`{ "packages": ["https://example.com/hello/index.js"] }`).
// '@gewrit/core' is a bare import: the page's import map points it at the running core.
import { lucide, peek } from '@gewrit/core';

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
					peek(host, { message: 'Hello from an extension', color: 'positive' });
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
				// `lucide()` wraps the inside of a Lucide icon (https://lucide.dev/icons/heart-handshake, ISC licence) in an <svg>.
				hand: lucide(
					'<path d="M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762"/>',
				),
			},
		}),
	},
];
