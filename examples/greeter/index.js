// A Gewrit package that shows two things the hello package does not: a setting, and an entry point.
// List its URL in `gewrit.config.json`. The site owner can set a value for the setting there:
// `{ "packages": ["https://example.com/greeter/index.js"], "settings": { "greeter.name": "Ada" } }`
import { GW_SETTINGS_CONTEXT, peek } from '@gewrit/core';

/** The name of the package. */
export const name = 'Greeter';

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		// A setting is data, like any extension. Start its key with the name of the package.
		// With `scope: 'user'`, the user's own value wins over the value of the site. `scope: 'site'` cannot be changed by the user.
		type: 'setting',
		alias: 'Greeter.Setting.Name',
		name: 'Name to greet',
		meta: { key: 'greeter.name', valueType: 'string', default: 'world', scope: 'user' },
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
							alias: 'Greeter.Command.Greet',
							name: 'Greet by name',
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
							type: 'toolbarItem',
							alias: 'Greeter.ToolbarItem.Greet',
							name: 'Greet by name',
							meta: { command: 'Greeter.Command.Greet', label: 'Greet by name' },
						},
					]);
				},
			},
		}),
	},
];
