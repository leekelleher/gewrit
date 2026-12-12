import type { GwAnyManifest } from '@gewrit/core';

/** The plain-text editor engine: a `<textarea>` behind the editor contract. */
export const name = 'Textarea';

export const extensions: GwAnyManifest[] = [
	{
		type: 'editor',
		alias: 'Gw.Editor.Textarea',
		name: 'Textarea editor',
		elementName: 'gw-textarea-editor',
		element: () => import('./textarea-editor.element.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Textarea.En',
		name: 'Textarea (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
