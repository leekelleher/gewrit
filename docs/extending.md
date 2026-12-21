# Writing an extension package

A package is an ES module. It exports a `name` and a list of manifests. Nothing runs when it loads: code runs when an extension is used, or in an `entryPoint` ([ADR 60](adr/0060-entry-point.md)).

```js
// hello/index.js
import { peek } from '@gewrit/core';

export const name = 'Hello';

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		type: 'command',
		alias: 'Hello.Command.Greet',
		name: 'Greet',
		api: async () => ({ default: { execute: ({ host }) => peek(host, { message: 'Hello' }) } }),
	},
	{
		type: 'toolbarItem',
		alias: 'Hello.ToolbarItem.Greet',
		name: 'Greet',
		meta: { command: 'Hello.Command.Greet', label: 'Say hello' },
	},
	{
		type: 'keybinding',
		alias: 'Hello.Keybinding.Greet',
		name: 'Greet',
		meta: { key: 'Mod+Shift+H', command: 'Hello.Command.Greet' },
	},
];
```

A complete example is in [`examples/hello/`](../examples/hello/index.js). [`examples/greeter/`](../examples/greeter/index.js) adds a setting and an entry point. Host the file anywhere (a CDN, your own server) and list its URL in the static `gewrit.config.json`. The built-in packages are listed there too, as `packages/<name>.js` ([ADR 47](adr/0047-built-in-packages.md)):

```json
{ "packages": ["https://example.com/hello/index.js"], "settings": { "storage-local.collections": "blog, notes" } }
```

`settings` is optional: it holds the values of the site for the settings of packages ([ADR 62](adr/0062-config-settings.md)). A relative URL is relative to the page. All packages load at the same time. A package that fails to load is logged and skipped ([ADR 33](adr/0033-package-loading.md)).

## `@gewrit/core`

A package imports `@gewrit/core` as a bare specifier. The page's import map points it at the running core, so a package needs no build step and no copy of the core ([ADR 46](adr/0046-core-import-map.md)). A page that does not use the Gewrit build needs this in its `<head>`:

```html
<script type="importmap">
	{ "imports": { "@gewrit/core": "./core.js" } }
</script>
```

For types, `npm run build` emits declarations to `dist/types/`. Point `@gewrit/core` at them in your `tsconfig.json`, as [`examples/tsconfig.json`](../examples/tsconfig.json) does.

## Manifests

Every manifest has a `type`, a unique `alias` (`Gw.<Type>.<Name>` for built-in extensions, your own prefix for yours) and a `name`. `weight` orders extensions of one type: the highest comes first, and equal weights keep their registration order. `meta` holds type-specific settings.

Elements load lazily. An element manifest has an `elementName` (the tag) and an optional `element: () => import('./my-element.js')` that defines it.

| `type`            | What it is                    | Key fields                                            |
| ----------------- | ----------------------------- | ----------------------------------------------------- |
| `command`         | Something to do               | `api: () => import(…)`, `meta?: { label?, icon? }`    |
| `toolbarItem`     | A toolbar button              | `meta: { command, label?, icon? }`                    |
| `headerItem`      | An element in the header      | `elementName`, `element?`                             |
| `footerItem`      | An element in the footer      | `elementName`, `element?`                             |
| `menuItem`        | An entry in the menu panel    | `meta: { command, label?, icon? }`                    |
| `keybinding`      | A shortcut for a command      | `meta: { key, command }`                              |
| `paletteSource`   | Rows for the command palette  | `meta?: { prefix?, sorted? }`, `api: () => import(…)` |
| `condition`       | True or false, as it changes  | `api: () => import(…)`, default export is a factory   |
| `icons`           | A set of SVG icons            | `icons: () => import(…)` (name → SVG)                 |
| `modal`           | An element for `openModal()`  | `elementName`, `element?`                             |
| `panel`           | An element for a docked panel | `elementName`, `element?`                             |
| `editor`          | The editor engine             | `elementName`, `element?`                             |
| `localization`    | Terms for one culture         | `meta: { culture }`, `localizations: () => import(…)` |
| `storageProvider` | Where documents are kept      | `api: () => import(…)`, default export is a factory   |
| `setting`         | A value to configure          | `meta: { key, valueType, default, scope, options? }`  |
| `entryPoint`      | Code that runs at boot        | `api: () => import(…)`, default export `{ onInit }`   |

### Commands

The default export of a command's module is its API:

```js
export default {
	execute({ host, consume }) {
		// `host` is the element that invoked the command. `consume(token)` reads a context from it.
		const { current } = consume(GW_EDITOR_CONTEXT);
		current.get()?.replaceSelection('Hello');
	},
	// Optional. Return an Observable<boolean>. Without it, the command is always enabled.
	isEnabled({ consume }) {
		return consume(GW_EDITOR_CONTEXT).current; // a State of the editor, or undefined
	},
};
```

`meta.label` is the text of the command, wherever commands are listed: the command palette shows it, and a toolbar item or a menu item without a label of its own uses it. A `#key` is a localization key, and `name` is the fallback. `meta.icon` is an icon name ([ADR 81](adr/0081-command-label-and-icon.md)).

```js
{
	type: 'command',
	alias: 'My.Command.Shout',
	name: 'Shout',
	meta: { label: '#my_shout', icon: 'megaphone' },
	api: () => import('./shout.js'),
}
```

Run a command from your own code with `consumeOnce(host, GW_COMMANDS_CONTEXT).execute(alias, host)`. A command that is unknown, disabled or fails gives `false` and a log message. It never throws ([ADR 37](adr/0037-commands.md)).

### Toolbar items and icons

A `toolbarItem` without `elementName` becomes a `gw-toolbar-button`: it shows the icon `meta.icon` (or the label as text), uses `meta.label` as the tooltip and the accessible name, and is disabled while its command is not enabled. Without a `label` or an `icon` of its own, it uses those of its command. A label that starts with `#` is a localization key (`label: '#my_label'`). Set `elementName` to use your own element. It gets the manifest as `.manifest`.

### Header and footer items

A `headerItem` sits at the left of the header, and a `footerItem` in the footer. Neither has a default element: set `elementName` (and `element`). The footer is a status line, so text that changes in a footer item is announced. Both honour `conditions`. The built-in `document-browser` package uses a header item for the name of the open document. Core uses a footer item for the pending chord, and gives it the context `GW_KEYBINDINGS_CONTEXT` (`pending`: the first step of a chord that waits, or `undefined`) ([ADR 72](adr/0072-header-and-footer-slots.md), [73](adr/0073-chord-status-footer-item.md)).

### Menu items

The `menu` package adds a toolbar button that opens a panel. Any package adds an entry to it with a `menuItem`. The entry is a button that runs `meta.command`. `meta.label` is its text (a `#key` is a term) and `meta.icon` is an icon name. Without them, it uses those of the command, and then `name`. The entry shows the first keybinding of the command, and is disabled while the command is not enabled. `conditions` hide it. After the command ran, the focus goes back to the editor ([ADR 76](adr/0076-menu.md)).

```js
{
	type: 'menuItem',
	alias: 'My.MenuItem.Shout',
	name: 'Shout',
	meta: { command: 'My.Command.Shout', label: 'Shout', icon: 'megaphone' },
}
```

### The command palette

The `palette` package opens a list of rows with `Mod+Shift+P` or `F1` (commands, typed as `>`) and `Mod+P` (documents). Add rows with a `paletteSource`. The text in the field decides the mode: a source with `meta.prefix` answers when the text starts with it, and a source without one answers otherwise. Sources of one mode share a list, highest weight first. `meta.sorted` puts the rows of the source in order of their label. The commands keep the order of their manifests (highest `weight` first), so give the commands of a package a weight to keep them together, and the ones that were chosen last come first ([ADR 85](adr/0085-palette-command-order-and-recents.md)). The module's default export has `rows(ctx)`. The palette asks once when a mode opens, and filters the rows: every word of the query must be in the `label` or the `detail`, in any order ([ADR 83](adr/0083-palette-source-and-palette-package.md)).

```js
{
	type: 'paletteSource',
	alias: 'My.PaletteSource.Snippets',
	name: 'Snippets',
	meta: { prefix: '!' },
	api: () => import('./snippets-source.js'),
}

// snippets-source.js
export default {
	async rows({ host, consume }) {
		return [{ label: 'Greeting', detail: 'snippet', icon: 'file', run: ({ consume }) => insertGreeting(consume) }];
	},
};
```

A row has a `label` and may have a `group` (a heading that rows next to each other share, [ADR 86](adr/0086-palette-groups.md)), a `detail`, an `icon`, a `shortcut` (text) and `enabled` (an `Observable<boolean>`; a row that is not enabled is dimmed and skipped). Set `translate: true` when the label comes from a manifest, so that a `#key` is a term. `run(ctx)` runs after the palette closed, with the host of the command that opened it, and then the focus goes to the editor. A source that rejects is logged, and the palette says that some results are missing.

To build your own button that runs a command, use `GwCommandController` in an element. Set `command`, and read `enabled`, `label`, `icon` and `shortcut`. `run({ focusEditor })` runs it ([ADR 82](adr/0082-command-controller.md)).

### Keybindings

`key` is modifiers and a key, joined with `+`: `Mod+B`, `Mod+Shift+H`, `Alt+F2`. `Mod` is Cmd on macOS and Ctrl elsewhere. The space bar is `Space`. The event must hold exactly the listed modifiers. Shortcuts work while the focus is inside the app, and while nothing has the focus. A key press from another element on the page is left alone ([ADR 38](adr/0038-keybindings.md), [69](adr/0069-keybindings-without-focus.md)). With nothing focused, a command gets an element inside the app as its `host`.

Two steps with a space between them make a chord: `Mod+K Mod+S`. The first step waits for the second, and the footer says so. Any key that does not finish the chord, Escape too, ends it. A chord wins over a single binding on its first key. More than two steps are ignored ([ADR 70](adr/0070-chords.md)).

Add `conditions` to limit where a binding applies. Use `Gw.Condition.EditorFocused` for keys that the editor needs, such as `Tab` and `Enter`. Without it, a binding would take the key from the toolbar and the modals ([ADR 68](adr/0068-keybinding-conditions.md)).

### Conditions

`conditions` is a field of every manifest: a list of `{ alias, ...config }`, and all of them must be true. A slot shows an extension only while they are, and a keybinding only matches while they are. Commands use `isEnabled()` instead. Other types ignore `conditions` ([ADR 67](adr/0067-conditions.md)).

```js
{
	type: 'toolbarItem',
	alias: 'My.ToolbarItem.Shout',
	name: 'Shout',
	conditions: [{ alias: 'Gw.Condition.Setting', key: 'my-package.shout', value: true }],
	meta: { command: 'My.Command.Shout', label: 'Shout' },
}
```

Core has two conditions. `Gw.Condition.EditorFocused` is true while the focus is inside the active editor and the editor is in edit mode. `Gw.Condition.Setting` is true while the setting `key` has the `value`. To add your own, register a `condition`. Its module exports a factory that returns an `Observable<boolean>`:

```js
{
	type: 'condition',
	alias: 'My.Condition.HasText',
	name: 'The editor has text',
	api: () => import('./has-text.js'),
}

// has-text.js: `config` is the entry in `conditions`, next to `host` and `consume`.
import { GW_EDITOR_CONTEXT, select } from '@gewrit/core';
export default ({ consume }) => select(consume(GW_EDITOR_CONTEXT).current, (editor) => !!editor?.getText());
```

A condition is false while its module loads, when its alias is unknown, and when it throws. So a conditional keybinding may miss the first key press after the page loads.

### Modals

```ts
import { GwModalToken, openModal } from '@gewrit/core';

export const CONFIRM_MODAL = new GwModalToken<{ question: string }, boolean>('My.Modal.Confirm', { layout: 'dialog' });

const confirmed = await openModal(this, CONFIRM_MODAL, { question: 'Delete it?' }); // boolean | undefined
```

Register a `modal` manifest with the same alias. The element gets `.data`, and `.modal.close(value)` to give the result back. `layout` is `dialog` (centred), `top` (centred across, near the top) or `drawer` (right, full height). Set `lightDismiss: true` next to it and a click outside the modal closes it too. Modals stack, and Escape closes the top one. A dismissed modal resolves to `undefined`. It does not reject ([ADR 41](adr/0041-modals.md)).

### Panels

Register a `panel` manifest. `togglePanel(host, alias)` opens it or closes it. `openPanel(host, alias)` returns a handle, and `closePanel(host)` closes the open panel. One panel is open at a time, docked on the right, and the editor shrinks. The element gets `.panel.close()` ([ADR 42](adr/0042-panels.md)).

### Notifications

```ts
import { peek, stay } from '@gewrit/core';

peek(this, { message: 'Saved', color: 'positive' }); // closes after 4 seconds
const handle = stay(this, { headline: 'Offline', message: 'Changes are kept here.', color: 'warning' });
handle.close();
```

`color` is `default`, `positive`, `warning` or `danger` ([ADR 43](adr/0043-notifications.md)). A `message` or `headline` that starts with `#` is a localization key (`message: '#my_saved'`), so that a command can show translated text ([ADR 59](adr/0059-localized-text.md)).

### Questions

```ts
import { confirm } from '@gewrit/core';

if (await confirm(this, { message: 'Discard your changes?', confirmLabel: 'Discard', color: 'danger' })) {
	// …
}
```

`confirm()` resolves to `true` only when the user confirms. Cancel and Escape give `false`. The focus starts on Cancel. The texts may be `#` keys too ([ADR 55](adr/0055-confirm.md)).

### The editor

An editor engine registers an `editor` manifest, and puts its `GwEditorApi` in the holder that the app provides:

```ts
const editor = consumeOnce(this, GW_EDITOR_CONTEXT);
editor.current.set(api); // on connect
editor.current.set(undefined); // on disconnect
```

Commands read `editor.current.get()`. The contract is the same for every engine: the observable `text`, `getText`, `setText`, `getSelection`, `setSelection`, `replaceSelection`, `focus`, the engine's `element` and the observable `editing` ([ADR 44](adr/0044-editor-context.md), [49](adr/0049-editor-contract-additions.md)). `replaceSelection` keeps the browser's undo history. To change a range in one undo step, select the range, replace it, and then select the result:

```ts
editor.setSelection(from, to);
editor.replaceSelection('new text');
editor.setSelection(start, end);
```

`editing` is `false` after the user pressed Escape in the editor: Tab then moves the focus on, so that the editor is not a keyboard trap. An engine that binds Tab must do this. The built-in engine is [`src/packages/textarea`](../src/packages/textarea/), and [`src/packages/markdown`](../src/packages/markdown/) is a package of commands and keybindings with the condition `Gw.Condition.EditorFocused` that works with any engine.

### Documents and storage

A `storageProvider` says where documents are kept. The app uses the provider with the highest weight. Its module's default export is a factory. It gets the same context as a command (`ctx.consume()` reads the settings, for example), runs once, and returns the API ([ADR 63](adr/0063-storage-provider-factory.md)):

```ts
import { GW_ANY_VERSION, GwStorageError } from '@gewrit/core';
import type { GwStorageProviderFactory } from '@gewrit/core';

const create: GwStorageProviderFactory = (ctx) => ({
	async collections() {
		return [{ id: 'blog', label: 'Blog' }];
	},
	async list(collection) {
		return [{ id: 'a', title: 'A', date: '2026-12-12' }];
	},
	async read(collection, id) {
		return { id, text: '…', version: '1' };
	},
	async create(collection, id, text) {
		return { version: '1' };
	}, // throw GwStorageError('exists', …) when the id is taken
	async save(collection, id, text, version) {
		return { version: '2' };
	}, // throw GwStorageError('conflict', …) when `version` is stale; GW_ANY_VERSION skips the check
});
export default create;
```

Every method rejects with a `GwStorageError`, whose `kind` is `conflict`, `exists`, `not-found`, `invalid` or `failed` ([ADR 51](adr/0051-storage-provider-type.md)). The built-in provider is [`storage-local`](../src/packages/storage-local/) (the browser). It reads the collections from the site setting `storage-local.collections`, a list of ids separated by commas ([ADR 79](adr/0079-storage-local-collections.md)). Gewrit has no server contract: a back end is a package with a `storageProvider` that talks to its server however it likes ([ADR 78](adr/0078-storage-without-a-server-contract.md)).

Extensions do not call a provider directly. `consumeOnce(host, GW_DOCUMENT_CONTEXT)` gives the document manager: `state` and `dirty` (observables), `collections()`, `list()`, `open()`, `newDocument()` and `save()` ([ADR 50](adr/0050-document-manager.md)).

### Settings

A `setting` declares a value that can be configured. Start its key with the name of your package:

```js
{
	type: 'setting',
	alias: 'My.Setting.Name',
	name: 'Name to greet',
	meta: { key: 'my-package.name', valueType: 'string', default: 'world', scope: 'user' },
}
```

The value is the user's own, else the site's (`settings` in `gewrit.config.json`), else the default. `scope: 'site'` means the user cannot change it. `meta.options` limits the allowed values. `consume(GW_SETTINGS_CONTEXT)` gives the settings manager: `get(key)`, `observe(key)`, `set(key, value)` and `reset(key)` ([ADR 61](adr/0061-setting-type.md)). A value of the wrong type is ignored with a warning. There is no settings screen yet.

### Entry points

An `entryPoint` runs code when the app starts, after all packages registered. Its module's default export is `{ onInit(ctx) }`:

```js
{
	type: 'entryPoint',
	alias: 'My.EntryPoint',
	name: 'Start',
	api: async () => ({
		default: {
			onInit: ({ host, consume, registry }) => {
				registry.register({ type: 'command', alias: 'My.Command.Late', name: 'Late', api: async () => ({ default: { execute() {} } }) });
				return () => {}; // optional: undo what you did
			},
		},
	}),
}
```

`registry` has `register`, `registerMany`, `unregister`, `get` and `byType`. What you register goes away when your entry point manifest is unregistered, after your cleanup ran. The app waits for all entry points before it shows the page, so keep them quick. One that throws is reported with a notification, and the app starts anyway ([ADR 60](adr/0060-entry-point.md)).

### Localization

```js
{
	type: 'localization',
	alias: 'My.Localization.En',
	name: 'My terms (English)',
	meta: { culture: 'en' },
	localizations: () => import('./en.js'), // default export: { my_label: 'Hello', my_count: (n) => `${n} items` }
}
```

In an element, use the controller: `readonly #localize = new GwLocalizeController(this)`, then `this.#localize.term('my_label')`. A missing term gives back its key. The culture is the `lang` of the page, then `en`. A package can override a core term with a localization of a higher weight than -100 ([ADR 45](adr/0045-localization.md)).

### Your own manifest types

```ts
import type { GwManifest } from '@gewrit/core';

interface MyManifest extends GwManifest {
	type: 'my-type';
	meta: { colour: string };
}

declare module '@gewrit/core' {
	interface GwManifestTypes {
		'my-type': MyManifest;
	}
}

registry.byType('my-type'); // Observable<readonly MyManifest[]>
```

### Contexts and state

Shared APIs reach an element through contexts, not through singletons. `<gw-app>` provides the extension registry, the commands, the settings, the editor holder, the document manager and the overlay managers. Read one in an element with `ContextConsumer`, or in a function with `consumeOnce(host, context)` (it throws when `host` is outside the app). Reactive values are `State<T>`; follow one with `GwObserveController`.

### Colours

The shell's colours are tokens: `--gw-bg`, `--gw-fg`, `--gw-surface` and `--gw-border`. Use them in your styles. The shell follows the system's light or dark scheme. A theme extension picks one by setting `--gw-color-scheme` (`light` or `dark`) on the page ([ADR 56](adr/0056-theme.md)).
