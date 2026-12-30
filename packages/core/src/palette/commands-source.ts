import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import { evaluateConditions } from '../conditions/conditions.ts';
import { describeCommand } from '../commands/describe-command.ts';
import { groupManifests } from '../extension-registry/group-manifests.ts';
import type { GwCommandManifest, GwPaletteRow, GwPaletteSourceApi } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT } from '../extension-registry/registry.ts';
import { PALETTE_COMMAND } from './manifests.ts';
import { readRecent, remember } from './recent.ts';

/**
 * Every command, with its label, its icon and its shortcut. The ones that were chosen last come first, newest first,
 * under "Recently used". Then come the groups, under their labels, highest weight first, and last the commands without a
 * group, under "Other commands". Within each, the highest weight comes first. A command whose conditions are false is
 * not listed. Neither is the command that opens the palette.
 */
const source: GwPaletteSourceApi = {
	async rows(ctx) {
		const { consume } = ctx;
		const registry = consume(GW_EXTENSION_REGISTRY_CONTEXT);
		const bindings = registry.byType('keybinding').get();
		// The command that opens the palette is not listed: the palette is open already. Its keys still close it.
		const all = registry
			.byType('command')
			.get()
			.filter(({ alias }) => alias !== PALETTE_COMMAND);
		const available = await Promise.all(all.map((manifest) => evaluateConditions(registry, manifest.conditions, ctx)));
		const manifests = all.filter((_, index) => available[index]);
		const row = (manifest: GwCommandManifest, group: string): GwPaletteRow => {
			const { alias } = manifest;
			return {
				...describeCommand(manifest, bindings),
				group,
				translate: true,
				run: async (ctx) => {
					if (await ctx.consume(GW_COMMANDS_CONTEXT).execute(alias, ctx.host)) remember(alias);
				},
			};
		};
		// Only the commands that are still there.
		const recent = readRecent().flatMap((alias) => manifests.find((manifest) => manifest.alias === alias) ?? []);
		const sections = groupManifests(
			manifests.filter((manifest) => !recent.includes(manifest)),
			registry.byType('group').get(),
		);
		const grouped = sections.flatMap(({ group, manifests }) =>
			group ? manifests.map((manifest) => row(manifest, group.meta?.label ?? group.name)) : [],
		);
		const others = sections.flatMap(({ group, manifests }) =>
			group ? [] : manifests.map((manifest) => row(manifest, '#gw_palette_other')),
		);
		return [...recent.map((manifest) => row(manifest, '#gw_palette_recent')), ...grouped, ...others];
	},
};

export default source;
