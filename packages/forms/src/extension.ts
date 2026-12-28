import type { GwAnyManifest, GwCommandManifest } from '@gewrit/core';
import * as commands from './commands.ts';
import type { GwPropertyValueKind } from './types.ts';

/** Content types and forms: the front matter of a document as fields, with the body below them. */
export const name = 'Forms';

/** True while the open document has a content type and shows as the view it is asked for. */
const VIEW_CONDITION = 'Gw.Condition.Forms.View';

const command = (
	alias: string,
	title: string,
	exportName: keyof typeof commands,
	label: string,
	view: 'form' | 'text',
): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Forms.${alias}`,
	name: title,
	meta: { label },
	conditions: [{ alias: VIEW_CONDITION, view }],
	api: async () => ({ default: commands[exportName] }),
});

const propertyEditor = (
	alias: string,
	title: string,
	elementName: string,
	accepts: GwPropertyValueKind,
): GwAnyManifest => ({
	type: 'propertyEditor',
	alias: `Gw.PropertyEditor.${alias}`,
	name: title,
	elementName,
	element: () => import('./property-editors.element.ts'),
	meta: { accepts },
});

export const extensions: GwAnyManifest[] = [
	{
		type: 'context',
		alias: 'Gw.Context.Forms',
		name: 'Forms',
		// After the documents: it follows them.
		weight: -10,
		api: () => import('./forms.context.ts'),
	},
	{
		type: 'workspace',
		alias: 'Gw.Workspace.Form',
		name: 'Form',
		conditions: [{ alias: VIEW_CONDITION, view: 'form' }],
		elementName: 'gw-form-workspace',
		element: () => import('./workspace.element.ts'),
	},
	{
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Forms.NewCommands',
		name: 'New document commands',
		api: () => import('./new-commands.entry.ts'),
	},
	{
		type: 'condition',
		alias: VIEW_CONDITION,
		name: 'Document view',
		api: () => import('./view.condition.ts'),
	},
	command('EditAsText', 'Edit as text', 'editAsText', '#forms_edit_as_text', 'form'),
	command('EditAsForm', 'Edit as form', 'editAsForm', '#forms_edit_as_form', 'text'),
	propertyEditor('Text', 'Text', 'gw-property-text', 'string'),
	propertyEditor('MultilineText', 'Multi-line text', 'gw-property-multiline', 'string'),
	propertyEditor('Number', 'Number', 'gw-property-number', 'number'),
	propertyEditor('Date', 'Date', 'gw-property-date', 'date'),
	propertyEditor('YesNo', 'Yes or no', 'gw-property-yes-no', 'boolean'),
	propertyEditor('Choice', 'Choice', 'gw-property-choice', 'string'),
	propertyEditor('Tags', 'Tags', 'gw-property-tags', 'strings'),
	propertyEditor('Rating', 'Rating', 'gw-property-rating', 'number'),
	{
		type: 'localization',
		alias: 'Gw.Localization.Forms.En',
		name: 'Forms (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];

export type * from './types.ts';
