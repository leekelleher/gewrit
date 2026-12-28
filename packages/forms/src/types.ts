import type { GwElementManifest, GwManifest } from '@gewrit/core';

/** One field of a content type: a key of the front matter, and the property editor that shows it. */
export interface GwContentTypeProperty {
	key: string;
	label: string;
	/** The alias of a `propertyEditor`, such as `Gw.PropertyEditor.Text`. */
	propertyEditor: string;
	/** What a new document starts with. A date field accepts `'today'`. */
	default?: unknown;
	/** The settings of the property editor. */
	[setting: string]: unknown;
}

/** The documents of one collection: they show as a form, with the fields in the front matter and a body below. */
export interface GwContentTypeManifest extends GwManifest {
	type: 'contentType';
	meta: {
		collection: string;
		/** What one document is called, such as `blog post`: the command is then "New blog post". */
		label: string;
		/** An icon name, for the command. */
		icon?: string;
		/** The filename of the first save, such as `{date}-{title}`: each name is a field. */
		filename?: string;
		/** `false` for a content type that has fields only. */
		body?: boolean;
		properties: GwContentTypeProperty[];
	};
}

/** What a property editor understands. A value of another kind is shown as it is, and not changed. */
export type GwPropertyValueKind = 'string' | 'number' | 'boolean' | 'strings' | 'date';

/** The element of a field. It is a {@link GwPropertyEditorElement}. */
export interface GwPropertyEditorManifest extends GwElementManifest {
	type: 'propertyEditor';
	meta?: { accepts?: GwPropertyValueKind };
}

/** The element of a property editor. It dispatches `change` after it set its own `value`. */
export interface GwPropertyEditorElement extends HTMLElement {
	/** `undefined` is empty. */
	value: unknown;
	/** The label, and the settings. */
	property: GwContentTypeProperty;
}

declare module '@gewrit/core' {
	interface GwManifestTypes {
		contentType: GwContentTypeManifest;
		propertyEditor: GwPropertyEditorManifest;
	}
}
