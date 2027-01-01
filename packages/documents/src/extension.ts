import type { GwAnyManifest, GwCommandManifest, GwPaletteSourceManifest } from '@gewrit/core';
import * as commands from './commands.ts';
import available from './available.condition.ts';
import { DOCUMENT_CONFLICT_MODAL, DOCUMENT_SAVE_AS_MODAL } from './tokens.ts';

/** Open, create and save documents, through the storage provider of the app. The command palette lists them. */
export const name = 'Documents';

/** True while something shows the document. */
const AVAILABLE_CONDITION = 'Gw.Condition.Document.Available';
/** True while the document that is open is a saved one. */
const SAVED_CONDITION = 'Gw.Condition.Document.Saved';
/** True while the text has changes that are not saved. */
const DIRTY_CONDITION = 'Gw.Condition.Document.Dirty';

const command = (
	alias: string,
	title: string,
	exportName: keyof typeof commands,
	label: string,
	icon: string,
	conditions?: GwCommandManifest['conditions'],
): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Document.${alias}`,
	name: title,
	group: 'Gw.Group.Documents',
	meta: { label, icon },
	...(conditions ? { conditions } : {}),
	api: async () => ({ default: commands[exportName] }),
});

/** The documents, for the command palette. With no prefix, they are what it shows first. */
const documentsSource: GwPaletteSourceManifest = {
	type: 'paletteSource',
	alias: 'Gw.PaletteSource.Documents',
	name: 'Documents',
	api: () => import('./documents-source.ts'),
};

/** The texts that are not saved, above the documents. */
const unsavedSource: GwPaletteSourceManifest = {
	type: 'paletteSource',
	alias: 'Gw.PaletteSource.Documents.Unsaved',
	name: 'Unsaved',
	weight: 10,
	api: () => import('./unsaved-source.ts'),
};

/** The recent documents, at the top of the commands list. */
const recentDocumentsSource: GwPaletteSourceManifest = {
	type: 'paletteSource',
	alias: 'Gw.PaletteSource.Documents.Recent',
	name: 'Recent documents',
	weight: 100,
	meta: { prefix: '>' },
	api: () => import('./recent-source.ts'),
};

export const extensions: GwAnyManifest[] = [
	{ type: 'group', alias: 'Gw.Group.Documents', name: 'Documents', meta: { label: '#doc_group' } },
	{
		type: 'context',
		alias: 'Gw.Context.Document',
		name: 'Documents',
		api: () => import('./document-context.ts'),
	},
	command('New', 'New document', 'newDocument', '#doc_new', 'plus', [{ alias: AVAILABLE_CONDITION }]),
	command('Save', 'Save document', 'save', '#doc_save', 'save', [{ alias: AVAILABLE_CONDITION }]),
	command('Open', 'Open document', 'openDocument', '#doc_open', 'search'),
	// Only while a saved document is open: there is nothing to delete in a new one.
	command('Delete', 'Delete document', 'deleteDocument', '#doc_delete', 'trash', [
		{ alias: AVAILABLE_CONDITION },
		{ alias: SAVED_CONDITION },
	]),
	// Only while there is something to discard.
	command('Discard', 'Discard changes', 'discard', '#doc_discard_changes', 'undo', [
		{ alias: AVAILABLE_CONDITION },
		{ alias: DIRTY_CONDITION },
	]),
	{
		type: 'condition',
		alias: AVAILABLE_CONDITION,
		name: 'Document available',
		// Imported with the package: Mod+S must not depend on a later download.
		api: async () => ({ default: available }),
	},
	{
		type: 'condition',
		alias: DIRTY_CONDITION,
		name: 'Document changed',
		api: () => import('./dirty.condition.ts'),
	},
	{
		type: 'condition',
		alias: SAVED_CONDITION,
		name: 'Document saved',
		api: () => import('./saved.condition.ts'),
	},
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Document.Save',
		name: 'Mod+S',
		meta: { key: 'Mod+S', command: 'Gw.Command.Document.Save' },
	},
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Document.Open',
		name: 'Mod+O',
		meta: { key: 'Mod+O', command: 'Gw.Command.Document.Open' },
	},
	{
		type: 'footerItem',
		alias: 'Gw.FooterItem.Document.Name',
		name: 'Document name',
		// At the left of the footer.
		weight: 100,
		elementName: 'gw-document-name',
		element: () => import('./document-name.element.ts'),
	},
	{
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Document.UrlHash',
		name: 'Document in the URL',
		api: () => import('./url-hash.entry.ts'),
	},
	{
		type: 'entryPoint',
		alias: 'Gw.EntryPoint.Document.Recent',
		name: 'Recent documents',
		api: () => import('./recent.entry.ts'),
	},
	unsavedSource,
	documentsSource,
	recentDocumentsSource,
	{
		type: 'modal',
		alias: DOCUMENT_SAVE_AS_MODAL.alias,
		name: 'Save as',
		meta: { label: '#doc_save_as' },
		elementName: 'gw-document-save-as',
		element: () => import('./save-as-modal.element.ts'),
	},
	{
		type: 'modal',
		alias: DOCUMENT_CONFLICT_MODAL.alias,
		name: 'Document conflict',
		meta: { label: '#doc_conflict_headline' },
		elementName: 'gw-document-conflict',
		element: () => import('./conflict-modal.element.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Document',
		name: 'Document icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Document.En',
		name: 'Documents (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
