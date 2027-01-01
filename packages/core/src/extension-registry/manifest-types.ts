import type { GwContext } from '../context/context.ts';
import type { Observable } from '../state/observable.ts';
import type {
	GwConditionConfig,
	GwConditional,
	GwElementManifest,
	GwGroupable,
	GwManifest,
	GwSlotItemManifest,
} from './manifest.ts';
import type { GwExtensionRegistry } from './registry.ts';

/** What a command receives when it runs. */
export interface GwHostArgs {
	/** The element that invoked the command. It sits inside the app, so it can reach the app's contexts. */
	readonly host: HTMLElement;
	/** Read a context from `host`. Throws when nothing provides it. */
	consume<T>(context: GwContext<string, T>): T;
}

/** The module a `command` manifest loads. The module's default export is the API. */
export interface GwCommandApi {
	execute(ctx: GwHostArgs): void | Promise<void>;
}

/**
 * Something the user can do, by alias: from the command palette, a toolbar button, a keybinding, or code.
 * `meta.label` is its text, and can be a term key (`#key`); the palette falls back to `name`. `meta.icon` is an icon
 * name. A toolbar item that has no label or icon of its own uses these.
 */
export interface GwCommandManifest extends GwManifest, GwConditional, GwGroupable {
	type: 'command';
	api: () => Promise<{ default: GwCommandApi }>;
	meta?: { label?: string; icon?: string; [key: string]: unknown };
}

/** The editor engine. A workspace shows the first one (highest weight). */
export interface GwEditorEngineManifest extends GwSlotItemManifest {
	type: 'editorEngine';
}

/**
 * What the app shows: it owns the header, main and footer, usually with `gw-workspace-layout`. Exactly one shows:
 * the one with the highest weight whose `conditions` are true.
 */
export interface GwWorkspaceManifest extends GwSlotItemManifest {
	type: 'workspace';
}

/**
 * A toolbar button. Without `elementName`, the shell renders `gw-toolbar-button`, which runs `meta.command`.
 * `meta.label` is the tooltip and the accessible name. `meta.icon` is an icon name (see `GwIconsManifest`).
 */
export interface GwToolbarItemManifest extends GwManifest, GwConditional, GwGroupable {
	type: 'toolbarItem';
	elementName?: string;
	element?: () => Promise<unknown>;
	meta: { command?: string; label?: string; icon?: string; [key: string]: unknown };
}

/** An element at the left of the header, such as the name of the document. */
export interface GwHeaderItemManifest extends GwSlotItemManifest, GwGroupable {
	type: 'headerItem';
}

/** An element in the footer. The footer is not a live region: an item that reports something sets `role="status"` itself. */
export interface GwFooterItemManifest extends GwSlotItemManifest, GwGroupable {
	type: 'footerItem';
}

/**
 * Run a command when a key combination is pressed. `key` looks like `Mod+Shift+H`; `Mod` is Ctrl, or Cmd on macOS.
 * Two steps with a space between them make a chord: `Mod+K Mod+S`. The key for the space bar is `Space`.
 * Add `conditions` to limit where the binding applies. Use `Gw.Condition.TextInputFocused` for keys the editor
 * needs, such as Tab and Enter.
 */
export interface GwKeybindingManifest extends GwManifest, GwConditional {
	type: 'keybinding';
	meta: { key: string; command: string };
}

/** What a condition receives when it starts: the command context, and its own entry in `conditions`. */
export interface GwConditionArgs extends GwHostArgs {
	readonly config: GwConditionConfig;
}

/** Makes the observable of a condition. It runs again for each extension that uses the condition. */
export type GwConditionFactory = (ctx: GwConditionArgs) => Observable<boolean>;

/**
 * Says whether something is true, as it changes. Extensions name it by alias in `conditions`.
 * The module loads on first use. Its default export is a `GwConditionFactory`.
 */
export interface GwConditionManifest extends GwManifest {
	type: 'condition';
	api: () => Promise<{ default: GwConditionFactory }>;
}

/**
 * A group of commands, toolbar items, header items or footer items, which name it in `group`. Its items stay together,
 * where the weight of the group puts it. The command palette lists commands under its label, and a slot gives it a
 * line on each side.
 */
export interface GwGroupManifest extends GwManifest {
	type: 'group';
	/** The label: text, or a term key that starts with `#`. Default: `name`. */
	meta?: { label?: string };
}

/** The element of a modal. Open it with `openModal()` and a `GwModalToken` that has the same alias. */
export interface GwModalManifest extends GwElementManifest {
	type: 'modal';
	/** The accessible name of the dialog: text, or a term key that starts with `#`. Default: `name`. */
	meta?: { label?: string };
}

/** The element of a panel, docked beside the workspace. Open it with `togglePanel()`. */
export interface GwPanelManifest extends GwElementManifest {
	type: 'panel';
	/** The title of the panel: text, or a term key that starts with `#`. Default: `name`. */
	meta?: { label?: string };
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
	/** Do what the row says. It runs after the palette closed, with the host of the command that opened it. */
	run(ctx: GwHostArgs): void | Promise<void>;
}

/** The module a `paletteSource` manifest loads. The module's default export is the API. */
export interface GwPaletteSourceApi {
	/** The rows of the source. The palette asks once each time it opens, and filters them itself. */
	rows(ctx: GwHostArgs): Promise<readonly GwPaletteRow[]>;
}

/**
 * Rows for the command palette. The text the user types decides which sources answer: those whose `meta.prefix`
 * starts it (`>`), or else those without a prefix. Sources with the same prefix share a list, highest weight first.
 */
export interface GwPaletteSourceManifest extends GwManifest, GwConditional {
	type: 'paletteSource';
	meta?: { prefix?: string };
	api: () => Promise<{ default: GwPaletteSourceApi }>;
}

/** What a context factory gives: the token, its value, and how to clean up when the app disconnects. */
export interface GwProvidedContext<T = unknown> {
	context: GwContext<string, T>;
	value: T;
	stop?(): void;
}

/** Makes the value of a context. It runs once, and it can read the contexts that exist already. */
export type GwContextFactory = (ctx: GwHostArgs) => GwProvidedContext;

/**
 * A context that a package provides to the whole app. The app creates them when it boots, after all packages
 * registered and before the entry points run, highest weight first. One that registers later is ignored.
 * A consumer in an element must pass `subscribe: true`: the element can exist before the context does.
 */
export interface GwContextManifest extends GwManifest {
	type: 'context';
	api: () => Promise<{ default: GwContextFactory }>;
}

/** The part of the registry that an entry point can use. What it registers goes away when the entry point does. */
export type GwEntryPointRegistry = Pick<GwExtensionRegistry, 'registerMany' | 'unregister' | 'get' | 'byType'> & {
	/** One argument: the package of what an entry point registers is the package of the entry point. */
	register(manifest: GwManifest | GwAnyManifest): void;
};

/** What an entry point receives when it starts. */
export interface GwEntryPointArgs extends GwHostArgs {
	registry: GwEntryPointRegistry;
}

/** The module an `entryPoint` manifest loads. The module's default export is the API. */
export interface GwEntryPointApi {
	/**
	 * Run code when the app starts. It may return a function that undoes what it did: it runs when the entry point
	 * manifest is unregistered. The extensions it registered are unregistered then too.
	 */
	onInit(ctx: GwEntryPointArgs): void | (() => void) | Promise<void | (() => void)>;
}

/**
 * Code that runs at boot, after all packages registered. The app waits for every entry point before it shows the
 * page, so keep them quick. One that fails is reported, and the app starts anyway.
 */
export interface GwEntryPointManifest extends GwManifest, GwConditional {
	type: 'entryPoint';
	api: () => Promise<{ default: GwEntryPointApi }>;
}

/** A value of a setting. */
export type GwSettingValue = string | number | boolean;

/**
 * A setting of a package. `meta.key` is the name to read it by, such as `storage-local.collections`: start it with the name of the
 * package. The site owner sets the value in `gewrit.config.json` (`settings`). `scope: 'site'` means only the site owner
 * can; with `scope: 'user'` the user's own value wins. `meta.options` limits the allowed values.
 */
export interface GwSettingManifest extends GwManifest {
	type: 'setting';
	meta: {
		key: string;
		valueType: 'string' | 'number' | 'boolean';
		default: GwSettingValue;
		scope: 'site' | 'user';
		options?: readonly GwSettingValue[];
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
	context: GwContextManifest;
	editorEngine: GwEditorEngineManifest;
	entryPoint: GwEntryPointManifest;
	footerItem: GwFooterItemManifest;
	group: GwGroupManifest;
	headerItem: GwHeaderItemManifest;
	icons: GwIconsManifest;
	keybinding: GwKeybindingManifest;
	localization: GwLocalizationManifest;
	modal: GwModalManifest;
	paletteSource: GwPaletteSourceManifest;
	panel: GwPanelManifest;
	setting: GwSettingManifest;
	toolbarItem: GwToolbarItemManifest;
	workspace: GwWorkspaceManifest;
}

export type GwAnyManifest = GwManifestTypes[keyof GwManifestTypes];
