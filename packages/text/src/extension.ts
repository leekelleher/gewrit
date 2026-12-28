import type { GwAnyManifest } from '@gewrit/core';

/** Plain text: a workspace, and an editor engine that is a `<textarea>` behind the text input contract. */
export const name = 'Text';

export const extensions: GwAnyManifest[] = [
	{
		type: 'workspace',
		alias: 'Gw.Workspace.Text',
		name: 'Text',
		// A workspace of another package, with the default weight, wins.
		weight: -10,
		elementName: 'gw-text-workspace',
		element: () => import('./text-workspace.element.ts'),
	},
	{
		type: 'editorEngine',
		alias: 'Gw.EditorEngine.Textarea',
		name: 'Textarea engine',
		elementName: 'gw-textarea-engine',
		element: () => import('./textarea-engine.element.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Text.En',
		name: 'Text (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
