# Writing an extension package

A package is an ES module. It exports a `name` and a list of manifests. Nothing runs until an extension is used.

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

A complete example is in [`examples/hello/`](../examples/hello/index.js). Host the file anywhere (a CDN, your own server) and list its URL in the static `gewrit.config.json`:

```json
{ "packages": ["https://example.com/hello/index.js"] }
```

A relative URL is relative to the page. All packages load at the same time. A package that fails to load is logged and skipped ([ADR 33](adr/0033-package-loading.md)).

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

| `type`         | What it is                    | Key fields                                            |
| -------------- | ----------------------------- | ----------------------------------------------------- |
| `command`      | Something to do               | `api: () => import(…)` with a default export          |
| `toolbarItem`  | A toolbar button              | `meta: { command, label, icon? }`                     |
| `keybinding`   | A shortcut for a command      | `meta: { key, command }`                              |
| `icons`        | A set of SVG icons            | `icons: () => import(…)` (name → SVG)                 |
| `modal`        | An element for `openModal()`  | `elementName`, `element?`                             |
| `panel`        | An element for a docked panel | `elementName`, `element?`                             |
| `editor`       | The editor engine             | `elementName`, `element?`                             |
| `localization` | Terms for one culture         | `meta: { culture }`, `localizations: () => import(…)` |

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

`color` is `default`, `positive`, `warning` or `danger` ([ADR 43](adr/0043-notifications.md)).

### The editor

An editor engine registers an `editor` manifest, and puts its `GwEditorApi` in the holder that the app provides:

```ts
const editor = consumeOnce(this, GW_EDITOR_CONTEXT);
editor.current.set(api); // on connect
editor.current.set(undefined); // on disconnect
```

Commands read `editor.current.get()`. The contract (`getText`, `setText`, `getSelection`, `replaceSelection`, `focus`, and the observable `text`) is the same for every engine ([ADR 44](adr/0044-editor-context.md)).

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

Shared APIs reach an element through contexts, not through singletons. `<gw-app>` provides the extension registry, the commands, the editor holder and the overlay managers. Read one in an element with `ContextConsumer`, or in a function with `consumeOnce(host, context)` (it throws when `host` is outside the app). Reactive values are `State<T>`; follow one with `GwObserveController`.
