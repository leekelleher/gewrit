import type { GwContext } from '../context/context.ts';
import type { Observable } from '../state/observable.ts';
import type { GwStorageProviderApi } from '../storage/storage.ts';
import type { GwConditionConfig, GwElementManifest, GwManifest } from './manifest.ts';
import type { GwExtensionRegistry } from './registry.ts';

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

/**
 * Something the user can do, by alias: from a toolbar button, a keybinding, the command palette, or code.
 * `meta.label` is its text, and can be a term key (`#key`); the palette falls back to `name`. `meta.icon` is an icon
 * name. A toolbar item or a menu item that has no label or icon of its own uses these.
 */
export interface GwCommandManifest extends GwManifest {
	type: 'command';
	api: () => Promise<{ default: GwCommandApi }>;
	meta?: { label?: string; icon?: string; [key: string]: unknown };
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

/** An element at the left of the header, such as the name of the document. */
export interface GwHeaderItemManifest extends GwElementManifest {
	type: 'headerItem';
}

/** An element in the footer. The footer is a status line: assistive technology reads what changes in it. */
export interface GwFooterItemManifest extends GwElementManifest {
	type: 'footerItem';
}

/**
 * An entry in the menu panel (the `menu` package): a button that runs `meta.command`.
 * `meta.label` is its text, and can be a term key (`#key`); it falls back to `name`. `meta.icon` is an icon name.
 * The entry shows the shortcut of the command, if a keybinding has one. Honours `conditions` and weight.
 */
export interface GwMenuItemManifest extends GwManifest {
	type: 'menuItem';
	meta: { command: string; label?: string; icon?: string };
}

/**
 * Run a command when a key combination is pressed. `key` looks like `Mod+Shift+H`; `Mod` is Ctrl, or Cmd on macOS.
 * Two steps with a space between them make a chord: `Mod+K Mod+S`. The key for the space bar is `Space`.
 * Add `conditions` to limit where the binding applies. Use `Gw.Condition.EditorFocused` for keys the editor
 * needs, such as Tab and Enter.
 */
export interface GwKeybindingManifest extends GwManifest {
	type: 'keybinding';
	meta: { key: string; command: string };
}

/** What a condition receives when it starts: the command context, and its own entry in `conditions`. */
export interface GwConditionContext extends GwCommandContext {
	readonly config: GwConditionConfig;
}

/** Makes the observable of a condition. It runs again for each extension that uses the condition. */
export type GwConditionFactory = (ctx: GwConditionContext) => Observable<boolean>;

/**
 * Says whether something is true, as it changes. Extensions name it by alias in `conditions`.
 * The module loads on first use. Its default export is a `GwConditionFactory`.
 */
export interface GwConditionManifest extends GwManifest {
	type: 'condition';
	api: () => Promise<{ default: GwConditionFactory }>;
}

/** The element of a modal. Open it with `openModal()` and a `GwModalToken` that has the same alias. */
export interface GwModalManifest extends GwElementManifest {
	type: 'modal';
}

/** The element of a panel. Open it with `openPanel()` or `togglePanel()`, by alias. */
export interface GwPanelManifest extends GwElementManifest {
	type: 'panel';
}

/** One line of the command palette. */
export interface GwPaletteRow {
	/** The text to show and to filter by. With `translate`, it can be a term key (`#key`). */
	label: string;
	/** Set when `label` comes from a manifest: a value that starts with `#` is then a term key. */
	translate?: boolean;
	/**
	 * A heading for the rows that follow, such as "Recently used". Rows next to each other with the same group share
	 * one heading. With `translate`, it can be a term key too. Rows without a group have no heading.
	 */
	group?: string;
	/** Smaller text next to the label, such as where a document is. The filter reads it too. */
	detail?: string;
	/** An icon name (see `GwIconsManifest`). */
	icon?: string;
	/** The keys that do the same, as the user knows them: `Ctrl+K U`. */
	shortcut?: string;
	/** Say when the row can be chosen. Without it, the row is always enabled. */
	enabled?: Observable<boolean>;
	/** Do what the row says. It runs after the palette closed, with the host of the command that opened it. */
	run(ctx: GwCommandContext): void | Promise<void>;
}

/** The module a `paletteSource` manifest loads. The module's default export is the API. */
export interface GwPaletteSourceApi {
	/** The rows of the source. The palette asks once each time it opens, and filters them itself. */
	rows(ctx: GwCommandContext): Promise<readonly GwPaletteRow[]>;
}

/**
 * Rows for the command palette. The text the user types decides which sources answer: those whose `meta.prefix`
 * starts it (`>`), or else those without a prefix. Sources with the same prefix share a list, highest weight first.
 * `meta.sorted` puts the rows of the source in order of their label.
 */
export interface GwPaletteSourceManifest extends GwManifest {
	type: 'paletteSource';
	meta?: { prefix?: string; sorted?: boolean };
	api: () => Promise<{ default: GwPaletteSourceApi }>;
}

/** Makes the API of a storage provider. It gets the same context as a command, so it can read settings. */
export type GwStorageProviderFactory = (ctx: GwCommandContext) => GwStorageProviderApi;

/**
 * Where documents are kept. The app uses one provider: the one with the highest weight.
 * The module loads on first use. Its default export is a `GwStorageProviderFactory`, which runs once.
 */
export interface GwStorageProviderManifest extends GwManifest {
	type: 'storageProvider';
	api: () => Promise<{ default: GwStorageProviderFactory }>;
}

/** The part of the registry that an entry point can use. What it registers goes away when the entry point does. */
export type GwEntryPointRegistry = Pick<
	GwExtensionRegistry,
	'register' | 'registerMany' | 'unregister' | 'get' | 'byType'
>;

/** What an entry point receives when it starts. */
export interface GwEntryPointContext extends GwCommandContext {
	registry: GwEntryPointRegistry;
}

/** The module an `entryPoint` manifest loads. The module's default export is the API. */
export interface GwEntryPointApi {
	/**
	 * Run code when the app starts. It may return a function that undoes what it did: it runs when the entry point
	 * manifest is unregistered. The extensions it registered are unregistered then too.
	 */
	onInit(ctx: GwEntryPointContext): void | (() => void) | Promise<void | (() => void)>;
}

/**
 * Code that runs at boot, after all packages registered. The app waits for every entry point before it shows the
 * page, so keep them quick. One that fails is reported, and the app starts anyway.
 */
export interface GwEntryPointManifest extends GwManifest {
	type: 'entryPoint';
	api: () => Promise<{ default: GwEntryPointApi }>;
}

/** A value of a setting. */
export type GwSettingValue = string | number | boolean;

/**
 * A setting of a package. `meta.key` is the name to read it by, such as `storage-local.collections`: start it with the name of the
 * package. The site owner sets the value in `gewrit.config.json` (`settings`). `scope: 'site'` means only the site owner
 * can; with `scope: 'user'` the user's own value wins. `meta.options` limits the allowed values.
 * `meta.label` is a term key (`#key`) for a settings screen.
 */
export interface GwSettingManifest extends GwManifest {
	type: 'setting';
	meta: {
		key: string;
		valueType: 'string' | 'number' | 'boolean';
		default: GwSettingValue;
		scope: 'site' | 'user';
		options?: readonly GwSettingValue[];
		label?: string;
	};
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
	condition: GwConditionManifest;
	editor: GwEditorManifest;
	entryPoint: GwEntryPointManifest;
	footerItem: GwFooterItemManifest;
	headerItem: GwHeaderItemManifest;
	icons: GwIconsManifest;
	keybinding: GwKeybindingManifest;
	localization: GwLocalizationManifest;
	menuItem: GwMenuItemManifest;
	modal: GwModalManifest;
	paletteSource: GwPaletteSourceManifest;
	panel: GwPanelManifest;
	setting: GwSettingManifest;
	storageProvider: GwStorageProviderManifest;
	toolbarItem: GwToolbarItemManifest;
}

export type GwAnyManifest = GwManifestTypes[keyof GwManifestTypes];
