import type { GwAnyManifest, GwCommandManifest, GwPaletteSourceManifest } from '@gewrit/core';
import * as commands from './commands.ts';
import { DOCUMENT_BROWSER_MODAL, DOCUMENT_CONFLICT_MODAL, DOCUMENT_SAVE_AS_MODAL } from './tokens.ts';

/** Browse, open, create and save documents, through the storage provider of the app. */
export const name = 'Document browser';

const command = (
	alias: string,
	title: string,
	exportName: keyof typeof commands,
	label: string,
	icon: string,
): GwCommandManifest => ({
	type: 'command',
	alias: `Gw.Command.Document.${alias}`,
	name: title,
	meta: { label, icon },
	api: async () => ({ default: commands[exportName] }),
});

/** The documents, for the command palette. With no prefix, they are what it shows first. */
const documentsSource: GwPaletteSourceManifest = {
	type: 'paletteSource',
	alias: 'Gw.PaletteSource.Documents',
	name: 'Documents',
	api: () => import('./documents-source.ts'),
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
	command('Browse', 'Browse documents', 'browse', '#doc_browse', 'folder'),
	command('New', 'New document', 'newDocument', '#doc_new', 'plus'),
	command('Save', 'Save document', 'save', '#doc_save', 'save'),
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Document.Browse',
		name: 'Mod+Shift+K',
		meta: { key: 'Mod+Shift+K', command: 'Gw.Command.Document.Browse' },
	},
	{
		type: 'keybinding',
		alias: 'Gw.Keybinding.Document.Save',
		name: 'Mod+S',
		meta: { key: 'Mod+S', command: 'Gw.Command.Document.Save' },
	},
	{
		type: 'headerItem',
		alias: 'Gw.HeaderItem.Document.Name',
		name: 'Document name',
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
	documentsSource,
	recentDocumentsSource,
	{
		type: 'modal',
		alias: DOCUMENT_BROWSER_MODAL.alias,
		name: 'Document browser',
		elementName: 'gw-document-browser',
		element: () => import('./browser-modal.element.ts'),
	},
	{
		type: 'modal',
		alias: DOCUMENT_SAVE_AS_MODAL.alias,
		name: 'Save as',
		elementName: 'gw-document-save-as',
		element: () => import('./save-as-modal.element.ts'),
	},
	{
		type: 'modal',
		alias: DOCUMENT_CONFLICT_MODAL.alias,
		name: 'Document conflict',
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
		name: 'Document browser (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
