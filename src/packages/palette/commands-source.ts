import { GW_COMMANDS_CONTEXT, GW_EXTENSION_REGISTRY_CONTEXT, shortcutOf } from '@gewrit/core';
import type { GwPaletteRow, GwPaletteSourceApi } from '@gewrit/core';
import { readRecent, remember } from './recent.ts';

/**
 * Every command, with its label, its icon and its shortcut. The ones that were chosen last come first, newest first,
 * under "Recently used". The others keep the order of the manifests: highest weight first, so a package can keep its
 * commands together. A command that cannot run now is not enabled.
 */
const source: GwPaletteSourceApi = {
	async rows({ host, consume }) {
		const registry = consume(GW_EXTENSION_REGISTRY_CONTEXT);
		const commands = consume(GW_COMMANDS_CONTEXT);
		const bindings = registry.byType('keybinding').get();
		const manifests = registry.byType('command').get();
		// Only the commands that are still there.
		const recent = readRecent().filter((alias) => manifests.some((manifest) => manifest.alias === alias));
		const rank = (alias: string): number => {
			const index = recent.indexOf(alias);
			return index === -1 ? recent.length : index;
		};
		// The sort is stable: commands that are not recent keep their order.
		return [...manifests]
			.sort((a, b) => rank(a.alias) - rank(b.alias))
			.map(({ alias, name, meta }): GwPaletteRow => ({
				label: meta?.label ?? name,
				// Without recent commands there is one list, and no headings.
				group: recent.length === 0 ? undefined : recent.includes(alias) ? '#palette_recent' : '#palette_other',
				translate: true,
				icon: meta?.icon,
				shortcut: shortcutOf(bindings, alias),
				enabled: commands.isEnabled(alias, host),
				run: async (ctx) => {
					if (await ctx.consume(GW_COMMANDS_CONTEXT).execute(alias, ctx.host)) remember(alias);
				},
			}));
	},
};

export default source;
