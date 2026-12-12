import type { GwContext } from '../context/context.ts';
import type { Observable } from '../state/observable.ts';
import type { GwStorageProviderApi } from '../storage/storage.ts';
import type { GwElementManifest, GwManifest } from './manifest.ts';

/** What a command receives when it runs. */
export interface GwCommandContext {
	/** The element that invoked the command. It sits inside the app, so it can reach the app's contexts. */
	readonly host: HTMLElement;
	/** Read a context from `host`. Throws when nothing provides it. */
	consume<T>(context: GwContext<string, T>): T;
}

/** The module a `command` manifest loads. The module's default export is the API. */
export interface GwCommandApi {
	execute(ctx: GwCommandContext): void | Promise<void>;
	/** Say when the command can run. Without it, the command is always enabled. */
	isEnabled?(ctx: GwCommandContext): Observable<boolean>;
}

/** Something the user can do, by alias: from a toolbar button, a keybinding, or code. */
export interface GwCommandManifest extends GwManifest {
	type: 'command';
	api: () => Promise<{ default: GwCommandApi }>;
}

/** The editor engine. The shell renders the first one (highest weight) in its main region. */
export interface GwEditorManifest extends GwElementManifest {
	type: 'editor';
}

/**
 * A toolbar button. Without `elementName`, the shell renders `gw-toolbar-button`, which runs `meta.command`.
 * `meta.label` is the tooltip and the accessible name. `meta.icon` is an icon name (see `GwIconsManifest`).
 */
export interface GwToolbarItemManifest extends GwManifest {
	type: 'toolbarItem';
	elementName?: string;
	element?: () => Promise<unknown>;
	meta: { command?: string; label?: string; icon?: string; [key: string]: unknown };
}

/**
 * Run a command when a key combination is pressed. `key` looks like `Mod+Shift+H`; `Mod` is Ctrl, or Cmd on macOS.
 * With `scope: 'editor'` the binding only matches while the key press comes from the active editor and the editor
 * is in edit mode (see `GwEditorApi.isEditing`). Use it for keys the editor needs, such as Tab and Enter.
 */
export interface GwKeybindingManifest extends GwManifest {
	type: 'keybinding';
	meta: { key: string; command: string; scope?: 'editor' };
}

/** The element of a modal. Open it with `openModal()` and a `GwModalToken` that has the same alias. */
export interface GwModalManifest extends GwElementManifest {
	type: 'modal';
}

/** The element of a panel. Open it with `openPanel()` or `togglePanel()`, by alias. */
export interface GwPanelManifest extends GwElementManifest {
	type: 'panel';
}

/**
 * Where documents are kept. The app uses one provider: the one with the highest weight.
 * The API loads on first use. Its default export is the `GwStorageProviderApi`.
 */
export interface GwStorageProviderManifest extends GwManifest {
	type: 'storageProvider';
	api: () => Promise<{ default: GwStorageProviderApi }>;
}

/** A set of icons: names that map to SVG markup. The set loads on first use. */
export interface GwIconsManifest extends GwManifest {
	type: 'icons';
	icons: () => Promise<{ default: Record<string, string> }>;
}

/** A term is text, or a function that builds text from arguments. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type GwLocalizationTerm = string | ((...args: any[]) => string);

/** The terms for one culture, such as `en` or `da-DK`. The dictionary loads on first use. */
export interface GwLocalizationManifest extends GwManifest {
	type: 'localization';
	meta: { culture: string };
	localizations: () => Promise<{ default: Record<string, GwLocalizationTerm> }>;
}

/**
 * Every manifest type, by name. `registry.byType('command')` reads its result type from here.
 * Packages add their own types with `declare module '@gewrit/core' { interface GwManifestTypes { … } }`.
 */
export interface GwManifestTypes {
	command: GwCommandManifest;
	editor: GwEditorManifest;
	icons: GwIconsManifest;
	keybinding: GwKeybindingManifest;
	localization: GwLocalizationManifest;
	modal: GwModalManifest;
	panel: GwPanelManifest;
	storageProvider: GwStorageProviderManifest;
	toolbarItem: GwToolbarItemManifest;
}

export type GwAnyManifest = GwManifestTypes[keyof GwManifestTypes];
