// A Gewrit package that shows what the hello package does not: settings, an entry point, a condition, a chord and
// a palette source.
// List its URL in `gewrit.config.json`. The site owner can set a value for a setting there:
// `{ "packages": ["https://example.com/greeter/index.js"], "settings": { "greeter.name": "Ada" } }`
import { GW_SETTINGS_CONTEXT, peek } from '@gewrit/core';

/** The name of the package. */
export const name = 'Greeter';

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		// A group keeps its commands and toolbar items together. An extension names it in `group`.
		type: 'group',
		alias: 'Greeter.Group',
		name: 'Greeter',
	},
	{
		// A setting is data, like any extension. Start its key with the name of the package.
		// With `scope: 'user'`, the user's own value wins over the value of the site. `scope: 'site'` cannot be changed by the user.
		type: 'setting',
		alias: 'Greeter.Setting.Name',
		name: 'Name to greet',
		meta: { key: 'greeter.name', valueType: 'string', default: 'world', scope: 'user' },
	},
	{
		type: 'setting',
		alias: 'Greeter.Setting.Shout',
		name: 'Show the shout button',
		meta: { key: 'greeter.shout', valueType: 'boolean', default: false, scope: 'user' },
	},
	{
		// An entry point runs when the app starts, after all packages registered. It may register more extensions.
		// They are removed again when the entry point goes away, so there is nothing to clean up by hand.
		type: 'entryPoint',
		alias: 'Greeter.EntryPoint',
		name: 'Add the greeting',
		api: async () => ({
			default: {
				onInit: ({ registry }) => {
					registry.registerMany([
						{
							type: 'command',
							group: 'Greeter.Group',
							alias: 'Greeter.Command.Greet',
							name: 'Greet by name',
							meta: { label: 'Greet by name' },
							api: async () => ({
								default: {
									execute: (ctx) => {
										const settings = ctx.consume(GW_SETTINGS_CONTEXT);
										peek(ctx.host, { message: `Hello, ${settings.get('greeter.name')}!`, color: 'positive' });
									},
								},
							}),
						},
						{
							type: 'command',
							group: 'Greeter.Group',
							alias: 'Greeter.Command.Shout',
							name: 'Shout the greeting',
							meta: { label: 'Shout the greeting' },
							api: async () => ({
								default: {
									execute: (ctx) => {
										const name = String(ctx.consume(GW_SETTINGS_CONTEXT).get('greeter.name'));
										peek(ctx.host, { message: `HELLO, ${name.toUpperCase()}!`, color: 'warning' });
									},
								},
							}),
						},
						{
							type: 'toolbarItem',
							group: 'Greeter.Group',
							alias: 'Greeter.ToolbarItem.Greet',
							name: 'Greet by name',
							meta: { command: 'Greeter.Command.Greet' },
						},
						{
							// A palette source adds rows to the command palette. Its prefix is the first character the user types:
							// Ctrl+Shift+P, then `@`, then part of a name.
							type: 'paletteSource',
							alias: 'Greeter.PaletteSource.Names',
							name: 'Greet someone',
							meta: { prefix: '@' },
							api: async () => ({
								default: {
									rows: async () =>
										['Ada', 'Grace', 'Linus'].map((who) => ({
											label: who,
											detail: 'Greet by name',
											run: (ctx) => {
												peek(ctx.host, { message: `Hello, ${who}!`, color: 'positive' });
											},
										})),
								},
							}),
						},
						{
							// A condition limits an extension. A slot shows this button only while the setting is on.
							// `Gw.Condition.Setting` comes with the core. The other fields of the entry are its settings.
							type: 'toolbarItem',
							group: 'Greeter.Group',
							alias: 'Greeter.ToolbarItem.Shout',
							name: 'Shout the greeting',
							conditions: [{ alias: 'Gw.Condition.Setting', key: 'greeter.shout', value: true }],
							meta: { command: 'Greeter.Command.Shout' },
						},
						{
							// Two steps with a space between them make a chord. It works while nothing has the focus, too.
							type: 'keybinding',
							alias: 'Greeter.Keybinding.Greet',
							name: 'Mod+K Mod+G',
							meta: { key: 'Mod+K Mod+G', command: 'Greeter.Command.Greet' },
						},
					]);
				},
			},
		}),
	},
];
