// The accessibility check extension type. An extension author gets these types from '@gewrit/accessibility'.
import type { GwManifest } from '@gewrit/core';

/** What a check gets. */
export interface GwAccessibilityCheckSource {
	/** The text as it is. */
	text: string;
	/** The same length, with front matter and code covered, so that a place in it is the same place in `text`. */
	prose: string;
}

/** A problem that a check found. */
export interface GwAccessibilityFinding {
	/** Where it is in the text: it is selected when the user picks the finding. */
	from: number;
	to: number;
	/** What is wrong: text, or a term key that starts with `#`. */
	message: string;
	/** How to repair it: text, or a term key that starts with `#`. */
	repair: string;
}

/** The default export of the module that an `accessibilityCheck` manifest loads. */
export type GwAccessibilityCheck = (
	source: GwAccessibilityCheckSource,
) => GwAccessibilityFinding[] | Promise<GwAccessibilityFinding[]>;

/** One rule of "Check accessibility". */
export interface GwAccessibilityCheckManifest extends GwManifest {
	type: 'accessibilityCheck';
	api: () => Promise<{ default: GwAccessibilityCheck }>;
}

declare module '@gewrit/core' {
	interface GwManifestTypes {
		accessibilityCheck: GwAccessibilityCheckManifest;
	}
}
