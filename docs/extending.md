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
{ "packages": ["https://example.com/hello/index.js"], "settings": { "storage-http.url": "/api/" } }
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
| `command`         | Something to do               | `api: () => import(…)` with a default export          |
| `toolbarItem`     | A toolbar button              | `meta: { command, label, icon? }`                     |
| `keybinding`      | A shortcut for a command      | `meta: { key, command, scope? }`                      |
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

Run a command from your own code with `consumeOnce(host, GW_COMMANDS_CONTEXT).execute(alias, host)`. A command that is unknown, disabled or fails gives `false` and a log message. It never throws ([ADR 37](adr/0037-commands.md)).

### Toolbar items and icons

A `toolbarItem` without `elementName` becomes a `gw-toolbar-button`: it shows the icon `meta.icon` (or the label as text), uses `meta.label` as the tooltip and the accessible name, and is disabled while its command is not enabled. A label that starts with `#` is a localization key (`label: '#my_label'`). Set `elementName` to use your own element. It gets the manifest as `.manifest`.

### Keybindings

`key` is modifiers and a key, joined with `+`: `Mod+B`, `Mod+Shift+H`, `Alt+F2`. `Mod` is Cmd on macOS and Ctrl elsewhere. The event must hold exactly the listed modifiers. There are no chords. Shortcuts work while the focus is inside the app ([ADR 38](adr/0038-keybindings.md)).

With `scope: 'editor'` a binding only matches a key press from the active editor, while it is in edit mode. Use it for keys that the editor needs, such as `Tab` and `Enter`. Without a scope, a binding would take the key from the toolbar and the modals ([ADR 48](adr/0048-keybinding-scope.md)).

### Modals

```ts
import { GwModalToken, openModal } from '@gewrit/core';

export const CONFIRM_MODAL = new GwModalToken<{ question: string }, boolean>('My.Modal.Confirm', { layout: 'dialog' });

const confirmed = await openModal(this, CONFIRM_MODAL, { question: 'Delete it?' }); // boolean | undefined
```

Register a `modal` manifest with the same alias. The element gets `.data`, and `.modal.close(value)` to give the result back. `layout` is `dialog` (centred) or `drawer` (right, full height). Modals stack, and Escape closes the top one. A dismissed modal resolves to `undefined`. It does not reject ([ADR 41](adr/0041-modals.md)).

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

Commands read `editor.current.get()`. The contract is the same for every engine: the observable `text`, `getText`, `setText`, `getSelection`, `setSelection`, `replaceSelection`, `focus`, the engine's `element` and `isEditing()` ([ADR 44](adr/0044-editor-context.md), [49](adr/0049-editor-contract-additions.md)). `replaceSelection` keeps the browser's undo history. To change a range in one undo step, select the range, replace it, and then select the result:

```ts
editor.setSelection(from, to);
editor.replaceSelection('new text');
editor.setSelection(start, end);
```

`isEditing()` is `false` after the user pressed Escape in the editor: Tab then moves the focus on, so that the editor is not a keyboard trap. An engine that binds Tab must do this. The built-in engine is [`src/packages/textarea`](../src/packages/textarea/), and [`src/packages/markdown`](../src/packages/markdown/) is a package of commands and `editor`-scoped keybindings that works with any engine.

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

Every method rejects with a `GwStorageError`, whose `kind` is `conflict`, `exists`, `not-found`, `invalid` or `failed` ([ADR 51](adr/0051-storage-provider-type.md)). The built-in providers are [`storage-http`](../src/packages/storage-http/) (the server API in [`openapi.yaml`](../src/api/openapi.yaml)) and [`storage-local`](../src/packages/storage-local/) (the browser).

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
