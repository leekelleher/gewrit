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
	/**
	 * Conditions that must all be true. A slot shows the extension, and a keybinding matches, only while they are.
	 * Other manifest types ignore this field.
	 */
	conditions?: readonly GwConditionConfig[];
}

/** A manifest that a slot renders as an element. */
export interface GwElementManifest extends GwManifest {
	/** The tag name of the element to create. */
	elementName: string;
	/** Load the module that defines `elementName`. Omit it when the element is already defined. */
	element?: () => Promise<unknown>;
}
