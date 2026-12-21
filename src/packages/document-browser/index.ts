import type { GwAnyManifest, GwCommandManifest, GwPaletteSourceManifest, GwToolbarItemManifest } from '@gewrit/core';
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

// The toolbar button takes its label and icon from the command.
const toolbarItem = (alias: string, weight: number): GwToolbarItemManifest => ({
	type: 'toolbarItem',
	alias: `Gw.ToolbarItem.Document.${alias}`,
	name: alias,
	weight,
	meta: { command: `Gw.Command.Document.${alias}` },
});

/** The documents, for the command palette. With no prefix, they are what it shows first. */
const documentsSource: GwPaletteSourceManifest = {
	type: 'paletteSource',
	alias: 'Gw.PaletteSource.Documents',
	name: 'Documents',
	api: () => import('./documents-source.ts'),
};

export const extensions: GwAnyManifest[] = [
	command('Browse', 'Browse documents', 'browse', '#doc_browse', 'folder'),
	command('New', 'New document', 'newDocument', '#doc_new', 'plus'),
	command('Save', 'Save document', 'save', '#doc_save', 'save'),
	// The weights put the buttons in this order, left to right.
	toolbarItem('Browse', 30),
	toolbarItem('New', 20),
	toolbarItem('Save', 10),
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
