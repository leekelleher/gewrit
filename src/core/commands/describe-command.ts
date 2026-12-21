import type { GwCommandManifest, GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import { shortcutOf } from './keybindings.controller.ts';

/** What a list of commands shows for a command. */
export interface GwCommandDescription {
	/** `meta.label` (text, or a term key `#key`), or else the name of the command. */
	label: string;
	/** `meta.icon`. */
	icon?: string;
	/** The first keybinding of the command, as the user knows it: `Ctrl+K U`. Empty when it has none. */
	shortcut: string;
}

/** The label, the icon and the shortcut of a command. The palette and `GwCommandController` both use it. */
export function describeCommand(
	manifest: GwCommandManifest,
	bindings: readonly GwKeybindingManifest[],
): GwCommandDescription {
	return {
		label: manifest.meta?.label ?? manifest.name,
		icon: manifest.meta?.icon,
		shortcut: shortcutOf(bindings, manifest.alias),
	};
}
