import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import { evaluateConditions } from '../conditions/conditions.ts';
import { describeCommand } from '../commands/describe-command.ts';
import type { GwPaletteRow, GwPaletteSourceApi } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { readRecent, remember } from './recent.ts';

/**
 * Every command, with its label, its icon and its shortcut. The ones that were chosen last come first, newest first,
 * under "Recently used", and the others under "Other commands" ("All commands" when none was chosen). They keep the
 * order of the manifests: highest weight first, so a package can keep its commands together. A command that cannot
 * run now is not enabled. A command whose conditions are false is not listed.
 */
const source: GwPaletteSourceApi = {
	async rows(ctx) {
		const { host, consume } = ctx;
		const registry = consume(GW_EXTENSION_REGISTRY_CONTEXT);
		const commands = consume(GW_COMMANDS_CONTEXT);
		const bindings = registry.byType('keybinding').get();
		const all = registry.byType('command').get();
		const available = await Promise.all(all.map((manifest) => evaluateConditions(registry, manifest.conditions, ctx)));
		const manifests = all.filter((_, index) => available[index]);
		// Only the commands that are still there.
		const recent = readRecent().filter((alias) => manifests.some((manifest) => manifest.alias === alias));
		const rank = (alias: string): number => {
			const index = recent.indexOf(alias);
			return index === -1 ? recent.length : index;
		};
		// The sort is stable: commands that are not recent keep their order.
		return [...manifests]
			.sort((a, b) => rank(a.alias) - rank(b.alias))
			.map((manifest): GwPaletteRow => {
				const { alias } = manifest;
				return {
					...describeCommand(manifest, bindings),
					group: recent.includes(alias)
						? '#gw_palette_recent'
						: recent.length === 0
							? '#gw_palette_all'
							: '#gw_palette_other',
					translate: true,
					enabled: commands.isEnabled(alias, host),
					run: async (ctx) => {
						if (await ctx.consume(GW_COMMANDS_CONTEXT).execute(alias, ctx.host)) remember(alias);
					},
				};
			});
	},
};

export default source;
