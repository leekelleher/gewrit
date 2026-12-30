/**
 * A reference to a `condition` extension, with the settings that condition reads.
 * `alias` names the condition. Any other field is a setting for it.
 */
export interface GwConditionConfig {
	alias: string;
	[setting: string]: unknown;
}

/** The fields every extension manifest has. */
export interface GwManifest {
	/** The extension type, for example `toolbarItem`. Slots and APIs find manifests by type. */
	type: string;
	/** A unique alias: `Gw.<Type>.<Name>` for built-in extensions, or the author's own prefix. */
	alias: string;
	/** A human-readable name. */
	name: string;
	/** Higher weight comes first. Default: 0. Manifests of equal weight keep their registration order. */
	weight?: number;
	/** Type-specific settings. */
	meta?: Record<string, unknown>;
}

/**
 * A manifest that can have conditions: a list of `{ alias, ...config }` that must all be true. What a false condition
 * does depends on the type: a slot leaves the extension out, a keybinding does not match, a command is not available,
 * a palette source gives no rows, and an entry point stops. The other types cannot have conditions.
 */
export interface GwConditional {
	conditions?: readonly GwConditionConfig[];
}

/** A manifest that can be in a group, with others of its region or list. */
export interface GwGroupable {
	/** The alias of a `group`. An alias that no group has is the same as none. */
	group?: string;
}

/** A manifest that a slot renders as an element. */
export interface GwElementManifest extends GwManifest {
	/** The tag name of the element to create. */
	elementName: string;
	/** Load the module that defines `elementName`. Omit it when the element is already defined. */
	element?: () => Promise<unknown>;
}

/** An element in a slot. The slot leaves it out while its conditions are not all true. */
export interface GwSlotItemManifest extends GwElementManifest, GwConditional {}
