# Writing an extension package

A package is an ES module. It exports a `name` and a list of manifests. Nothing runs when it loads: code runs when an extension is used, or in an `entryPoint` ([ADR 60](adr/0060-entry-point.md)).

## Your first extension

No build step is needed.

1. In your Gewrit folder, save the code below as `basic/index.js`.
2. Add `"basic/index.js"` to `packages` in `gewrit.config.json`.
3. Reload. A "Say hello" button is in the toolbar, the palette (Ctrl+Shift+P) lists the command as "Greet", and Ctrl+Shift+H runs it.

```js
// basic/index.js
import { peek } from '@gewrit/core';

export const name = 'Basic';

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		type: 'command',
		alias: 'Basic.Command.Greet',
		name: 'Greet',
		api: async () => ({ default: { execute: ({ host }) => peek(host, { message: 'Hello' }) } }),
	},
	{
		type: 'toolbarItem',
		alias: 'Basic.ToolbarItem.Greet',
		name: 'Greet',
		meta: { command: 'Basic.Command.Greet', label: 'Say hello' },
	},
	{
		type: 'keybinding',
		alias: 'Basic.Keybinding.Greet',
		name: 'Greet',
		meta: { key: 'Mod+Shift+H', command: 'Basic.Command.Greet' },
	},
];
```

A complete example is in [`examples/basic/`](../examples/basic/index.js). [`examples/advanced/`](../examples/advanced/index.js) adds a setting, an entry point, a condition, a chord and a palette source. Host the file anywhere (a CDN, your own server) and list its URL in the static `gewrit.config.json`. The built-in packages are listed there too, as `packages/<name>.js` ([ADR 47](adr/0047-built-in-packages.md)):

```json
{ "packages": ["https://example.com/basic/index.js"], "settings": { "storage-local.collections": "blog, notes" } }
```

`settings` is optional: it holds the values of the site for the settings of packages ([ADR 62](adr/0062-config-settings.md)). A relative URL is relative to the page. All packages load at the same time. A package that fails to load is logged and skipped, and a notification names it ([ADR 33](adr/0033-package-loading.md), [104](adr/0104-start-up-failures.md)).

To try the examples in the browser, run `npm run dev:examples`. The dev server then adds them to the `gewrit.config.json` it serves. The file on disk does not change. [`examples/demo`](../examples/demo/index.js) is the package of the GitHub Pages demo.

## Words

| Word          | What it means                                                                           |
| ------------- | --------------------------------------------------------------------------------------- |
| package       | An ES module with a `name` and a list of manifests                                      |
| extension     | What one manifest registers                                                             |
| workspace     | What the app shows: header, main and footer. Exactly one shows at a time                |
| editor engine | The element that edits plain text, such as the textarea. It registers as `editorEngine` |
| text input    | Anything that offers `GwTextInputApi`: an editor engine, or a focused field of a form   |
| view          | What shows the text of the open document to the document manager (`GwDocumentView`)     |
| context       | A shared API that you read with a token                                                 |
| content type  | The properties of the documents of one collection                                       |
| property      | One key of the front matter. Its `propertyEditor` is the element that edits it          |

## `@gewrit/core`

A package imports `@gewrit/core` as a bare specifier. The page's import map points it at the running core, so a package needs no build step and no copy of the core ([ADR 46](adr/0046-core-import-map.md)). A page that does not use the Gewrit build needs this in its `<head>`:

```html
<script type="importmap">
	{ "imports": { "@gewrit/core": "./core.js" } }
</script>
```

For types, `npm run build` emits declarations to `apps/editor/dist/types/`. Point `@gewrit/core` at `apps/editor/dist/types/core/src/index.d.ts` in your `tsconfig.json`, as [`examples/tsconfig.json`](../examples/tsconfig.json) does.

## Manifests

Every manifest has a `type`, a unique `alias` (`Gw.<Type>.<Name>` for built-in extensions, your own prefix for yours) and a `name`. `weight` orders extensions of one type: the highest comes first, and equal weights keep their registration order. `meta` holds type-specific settings.

Elements load lazily. An element manifest has an `elementName` (the tag) and an optional `element: () => import('./my-element.js')` that defines it.

| `type`            | What it is                     | Key fields                                            |
| ----------------- | ------------------------------ | ----------------------------------------------------- |
| `command`         | Something to do                | `api: () => import(…)`, `meta?: { label?, icon? }`    |
| `toolbarItem`     | A toolbar button               | `meta: { command, label?, icon? }`                    |
| `headerItem`      | An element in the header       | `elementName`, `element?`                             |
| `footerItem`      | An element in the footer       | `elementName`, `element?`                             |
| `group`           | A group of items               | `meta?: { label? }`                                   |
| `keybinding`      | A shortcut for a command       | `meta: { key, command }`                              |
| `paletteSource`   | Rows for the command palette   | `meta?: { prefix? }`, `api: () => import(…)`          |
| `condition`       | True or false, as it changes   | `api: () => import(…)`, default export is a factory   |
| `icons`           | A set of SVG icons             | `icons: () => import(…)` (name → SVG)                 |
| `modal`           | An element for `openModal()`   | `elementName`, `element?`                             |
| `panel`           | An element beside the editor   | `elementName`, `element?`, `meta?: { label? }`        |
| `editorEngine`    | The editor engine              | `elementName`, `element?`                             |
| `workspace`       | What the app shows             | `elementName`, `element?`, `conditions?`              |
| `contentType`     | The properties of a collection | `meta`, below                                         |
| `propertyEditor`  | The element of a property      | `elementName`, `element?`, `meta?: { accepts? }`      |
| `localization`    | Terms for one culture          | `meta: { culture }`, `localizations: () => import(…)` |
| `storageProvider` | Where documents are kept       | `@gewrit/documents`, below                            |
| `setting`         | A value to configure           | `meta: { key, valueType, default, scope, options? }`  |
| `context`         | A shared API of a package      | `api: () => import(…)`, default export is a factory   |
| `entryPoint`      | Code that runs at boot         | `api: () => import(…)`, default export `{ onInit }`   |

### Commands

The default export of a command's module is its API:

```js
export default {
	execute({ host, consume }) {
		// `host` is an element inside the app, not the one that invoked the command.
		// `consume(token)` reads a context from around the invoking element.
		const { current } = consume(GW_TEXT_INPUT_CONTEXT);
		current.get()?.replaceSelection('Hello');
	},
};
```

`meta.label` is the text of the command, wherever commands are listed: the command palette shows it, and a toolbar item without a label of its own uses it. A `#key` is a localization key, and `name` is the fallback. `meta.icon` is an icon name ([ADR 81](adr/0081-command-label-and-icon.md)).

```js
{
	type: 'command',
	alias: 'My.Command.Shout',
	name: 'Shout',
	meta: { label: '#my_shout', icon: 'megaphone' },
	api: () => import('./shout.js'),
}
```

To say when a command can run, give its manifest `conditions` (see Conditions). A command that cannot run is not listed.

For a command that works on the focused text input, use `textInputCommand(run)`, with the condition `{ alias: 'Gw.Condition.TextInputAvailable' }`. `run(input, args)` gets the input:

```js
export default textInputCommand((input) => input.replaceSelection('Hello'));
```

Run a command from your own code with `consumeOnce(host, GW_COMMANDS_CONTEXT).execute(alias, host)`. A command that is unknown, not available or fails gives `false`. An unknown one and a failure are logged. It never throws ([ADR 37](adr/0037-commands.md)).

### Groups

A `group` keeps commands, toolbar items, header items or footer items together. An extension names it by alias in `group`:

```js
{ type: 'group', alias: 'My.Group', name: 'My tools' },
{ type: 'command', alias: 'My.Command.Shout', name: 'Shout', group: 'My.Group', api: () => import('./shout.js') },
```

The label is `meta.label` (text, or a `#key`), or else `name`. A group takes its place by its own `weight`, among the items without a group, and in a group the items sort by their weight. In the header, toolbar and footer, a group has the role `group`, its label as the accessible name, and a line between it and its neighbours. It is not shown while it has nothing to show. In the command palette, the label is a heading. An alias that no group has is the same as none. The keyboard shortcuts dialog lists the groups too. To order your own list the same way, use `groupManifests(manifests, groups)`: it takes manifests with the highest weight first, and gives sections of `{ group?, manifests }`. The built-in groups are `Gw.Group.Documents`, `Gw.Group.Markdown`, `Gw.Group.TextInsert` and `Gw.Group.TextTransform` (the last one only when the site loads `text-transform`, which the default app does not), so a package can add to them ([ADR 134](adr/0134-group-type.md)).

### Toolbar items and icons

The toolbar is for actions. What says who or where the user is goes in the header, and what reports state goes in the footer ([ADR 132](adr/0132-region-names-stay.md)).

A `toolbarItem` without `elementName` becomes a `gw-toolbar-button`: it shows the icon `meta.icon` (or the label as text), uses `meta.label` as the tooltip and the accessible name, and is not shown while its command is not available. Without a `label` or an `icon` of its own, it uses those of its command. A label that starts with `#` is a localization key (`label: '#my_label'`). Set `elementName` to use your own element. It gets the manifest as `.manifest`.

### Header and footer items

They show in a workspace that uses `gw-workspace-layout`, as the built-in ones do (see Workspaces).

A `headerItem` sits at the left of the header, for identity or context. A `footerItem` sits in the footer, for state. Neither has a default element: set `elementName` (and `element`). The footer is not a live region itself: an item that reports something wraps its text in an element with `role="status"`, which is always there, so that a screen reader announces the change ([ADR 101](adr/0101-palette-accessibility.md)). A change of workspace makes new footer items, so a message that arrives with it can be lost: use `peek()` for one that must be heard. Both honour `conditions`. The built-in `documents` package uses a footer item for the name of the open document (weight 100, so it is at the left). Core uses footer items for the pending chord and for the status, which is at the right end (weight -100). The status shows the message of `peek()`: a dot in the colour of the message, and the text. The chord item has the context `GW_KEYBINDINGS_CONTEXT` (`pending`: the first step of a chord that waits, or `undefined`) ([ADR 72](adr/0072-header-and-footer-slots.md), [73](adr/0073-chord-status-footer-item.md)).

### The command palette

The core has a command palette. `Mod+Shift+P` or `F1` opens it with the commands (typed as `>`), and `openPalette(ctx, prefix)` opens it in the mode of a prefix. The `documents` package opens the mode without a prefix with `Mod+O` ([ADR 94](adr/0094-palette-in-core.md)). Add rows with a `paletteSource`. The text in the field decides the mode: a source with `meta.prefix` answers when the text starts with it, and a source without one answers otherwise. Sources of one mode share a list, highest weight first. The commands that were chosen last come first. Then come the commands of each group, under its label, and last those without a group. Within each, the highest `weight` comes first ([ADR 85](adr/0085-palette-command-order-and-recents.md), [134](adr/0134-group-type.md)). The module's default export has `rows(ctx)`. The palette asks once when a mode opens, and filters the rows: every word of the query must be in the `label` or the `detail`, in any order ([ADR 83](adr/0083-palette-source-and-palette-package.md)).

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

A row has a `label` and may have a `group` (a heading that rows next to each other share, shown when the mode has two or more groups, [ADR 86](adr/0086-palette-groups.md), [94](adr/0094-palette-in-core.md)), a `detail`, an `icon` and a `shortcut` (text). Set `translate: true` when the label comes from a manifest, so that a `#key` is a term. `run(ctx)` runs after the palette closed, with the host of the command that opened it, and then the focus goes to the editor. A source that rejects is logged, and the palette says that some results are missing.

To build your own button that runs a command, use `GwCommandController` in an element. Set `command`, and read `available`, `label`, `icon` and `shortcut`. `run()` runs it ([ADR 82](adr/0082-command-controller.md)).

### Keybindings

`key` is modifiers and a key, joined with `+`: `Mod+B`, `Mod+Shift+H`, `Alt+F2`. `Mod` is Cmd on macOS and Ctrl elsewhere. The space bar is `Space`. The event must hold exactly the listed modifiers. Shortcuts work while the focus is inside the app, and while nothing has the focus. A key press from another element on the page is left alone ([ADR 38](adr/0038-keybindings.md), [69](adr/0069-keybindings-without-focus.md)). With nothing focused, a command reads its contexts from an element inside the app.

Two steps with a space between them make a chord: `Mod+K Mod+S`. The first step waits for the second, and the footer says so. Any key that does not finish the chord, Escape too, ends it. A chord wins over a single binding on its first key. More than two steps are ignored ([ADR 70](adr/0070-chords.md)).

`describeKey(key)` gives a `key` as the user knows it: `Mod+K U` becomes `Ctrl+K U`, or `Cmd+K U` on macOS. The `shortcuts` package lists every keybinding with it ([ADR 130](adr/0130-keyboard-shortcuts-dialog.md)).

Add `conditions` to limit where a binding applies. Use `Gw.Condition.TextInputFocused` for keys that the editor needs, such as `Enter`. Without it, a binding would take the key from the toolbar and the modals ([ADR 68](adr/0068-keybinding-conditions.md)).

### Conditions

`conditions` is a list of `{ alias, ...config }`, and all of them must be true. Slot items (`toolbarItem`, `headerItem`, `footerItem`, `editorEngine`, `workspace`) are shown only while they are, a `keybinding` only matches while they are, a `command` is available only while they are (it is left out of the palette and the toolbar, and it does not run), a `paletteSource` gives no rows otherwise, and an `entryPoint` runs only while they are true. The other types cannot have `conditions` ([ADR 67](adr/0067-conditions.md), [96](adr/0096-conditions-on-more-types.md), [133](adr/0133-conditions-are-the-only-gate.md)).

```js
{
	type: 'toolbarItem',
	alias: 'My.ToolbarItem.Shout',
	name: 'Shout',
	conditions: [{ alias: 'Gw.Condition.Setting', key: 'my-package.shout', value: true }],
	meta: { command: 'My.Command.Shout', label: 'Shout' },
}
```

Core has three conditions. `Gw.Condition.TextInputAvailable` is true while there is a text input: use it for commands. `Gw.Condition.TextInputFocused` is true while the focus is inside the focused text input: use it for keybindings. `Gw.Condition.Setting` is true while the setting `key` has the `value`. The `documents` package adds `Gw.Condition.Document.Available`, true while something shows the document. To add your own, register a `condition`. Its module exports a factory that returns an `Observable<boolean>`:

```js
{
	type: 'condition',
	alias: 'My.Condition.HasText',
	name: 'The editor has text',
	api: () => import('./has-text.js'),
}

// has-text.js: `config` is the entry in `conditions`, next to `host` and `consume`.
import { GW_TEXT_INPUT_CONTEXT, select } from '@gewrit/core';
export default ({ consume }) => select(consume(GW_TEXT_INPUT_CONTEXT).current, (input) => !!input?.getText());
```

A condition is false while its module loads, when its alias is unknown, and when it throws. So a conditional keybinding may miss the first key press after the page loads.

### Modals

```ts
import { GwModalToken, openModal } from '@gewrit/core';

export const CONFIRM_MODAL = new GwModalToken<{ question: string }, boolean>('My.Modal.Confirm', { layout: 'dialog' });

const confirmed = await openModal(this, CONFIRM_MODAL, { question: 'Delete it?' }); // boolean | undefined
```

Register a `modal` manifest with the same alias. `meta.label` is the accessible name of the dialog (text, or a `#` key), else the `name` of the manifest. The element gets `.data`, and `.modal.close(value)` to give the result back. `layout` is `dialog` (centred) or `top` (centred across, near the top). Set `lightDismiss: true` next to it and a click outside the modal closes it too. Modals stack, and Escape closes the top one. `isModalOpen(host, alias?)` tells whether a modal (or the one with that alias) is open ([ADR 95](adr/0095-overlay-list-and-is-modal-open.md)). A dismissed modal resolves to `undefined`. It does not reject ([ADR 41](adr/0041-modals.md)).

### Panels

```ts
import { togglePanel } from '@gewrit/core';

await togglePanel(host, 'My.Panel.Notes'); // opens it, or closes it when it is open
```

Register a `panel` manifest with that alias. The app shows its element beside the workspace, under `meta.label` (or `name`) and a close button. One panel is open at a time, and on a narrow window it covers the workspace. The element gets `.panel.close()`. It takes the focus when it opens: use `delegatesFocus`, or else the close button gets it. It reads shared state from contexts, such as the text input of `GW_TEXT_INPUT_CONTEXT` ([ADR 128](adr/0128-panels-return.md)).

### Notifications

```ts
import { peek, stay } from '@gewrit/core';

peek(this, { message: 'Saved', color: 'positive' }); // in the status of the footer, for 4 seconds
const handle = stay(this, { headline: 'Offline', message: 'Changes are kept here.', color: 'warning' });
handle.close();
```

`peek()` is for a short message that needs no answer: it shows in the status at the right of the footer, a new one replaces it, and it shows the `message` and the `color` only. `stay()` is a notification at the bottom right, with a close button, for a message that must be read, such as an error ([ADR 102](adr/0102-status-in-the-footer.md)). `color` is `default`, `positive`, `warning` or `danger` ([ADR 43](adr/0043-notifications.md)). A `message` or `headline` that starts with `#` is a localization key (`message: '#my_saved'`), so that a command can show translated text ([ADR 59](adr/0059-localized-text.md)).

### Questions

```ts
import { confirm } from '@gewrit/core';

if (await confirm(this, { message: 'Discard your changes?', confirmLabel: 'Discard', color: 'danger' })) {
	// …
}
```

`confirm()` resolves to `true` only when the user confirms. Cancel and Escape give `false`. The focus starts on Cancel. The texts may be `#` keys too ([ADR 55](adr/0055-confirm.md)).

### Editor engines and text inputs

An editor engine registers an `editorEngine` manifest, and puts its `GwTextInputApi` in the holder that the app provides:

```ts
const textInput = consumeOnce(this, GW_TEXT_INPUT_CONTEXT);
textInput.current.set(api); // on connect
textInput.current.set(undefined); // on disconnect
```

The holder has the focused text input: in a form, that can be a field, or nothing. Commands read `textInput.current.get()`. The contract is the same for every engine: the observable `text`, `getText`, `setText`, `getSelection`, `setSelection`, `replaceSelection`, `focus` and the engine's `element`. `setSelection` does not scroll: an engine can offer `revealSelection` for that ([ADR 44](adr/0044-editor-context.md), [49](adr/0049-editor-contract-additions.md)). `replaceSelection` keeps the browser's undo history. To change a range in one undo step, select the range, replace it, and then select the result:

```ts
input.setSelection(from, to);
input.replaceSelection('new text');
input.setSelection(start, end);
```

`applyEdit(input, { from, to, insert, selection? })` does the same in one call. Without `selection`, the selection stays where it was, moved by the edit.

Tab moves the focus, and no built-in package binds it. An engine or extension that binds Tab must give the user a way out with the keyboard, and say what it is: otherwise the editor is a keyboard trap. In a form, that binding also takes Tab from the other fields ([ADR 143](adr/0143-tab-moves-the-focus.md)). The built-in engine is [`packages/text`](../packages/text/), and [`packages/markdown`](../packages/markdown/) is a package of commands and keybindings with the condition `Gw.Condition.TextInputFocused` that works with any engine.

### Workspaces

A `workspace` is what the app shows: it owns the header, main and footer. Exactly one shows, the one with the highest weight whose `conditions` are true ([ADR 118](adr/0118-workspace-as-the-top-level.md)). The core has `Gw.Workspace.Empty` (weight -100), [`packages/text`](../packages/text/) has `Gw.Workspace.Text` (-10), and `forms` has `Gw.Workspace.Form` (0).

Put your content in `<gw-workspace-layout>`. It adds the toolbar and the header and footer items around it:

```js
this.shadowRoot.innerHTML = '<gw-workspace-layout><p>My content</p></gw-workspace-layout>';
```

Give the workspace element itself `display: flex; flex: 1; min-width: 0`, or the layout does not fill the window. A workspace that does not load is logged, and the next one shows.

A workspace without it has no toolbar, header or footer, and shows no `peek()` status (screen readers still hear it). The command palette still works.

A workspace that shows the open document attaches a view to the document manager, and detaches it when it disconnects ([ADR 113](adr/0113-the-manager-holds-the-text.md)):

```js
const detach = documents.attach({
	element: this,
	focus: () => this.focus(),
	setText: (text, { keep } = {}) => this.show(text, keep), // `keep`: from another tab, so keep the caret
	suggestId: () => 'a-filename', // optional: the first save then asks only for the filename
});
documents.edit(newText); // when the user changes something
```

To show the site's editor engine inside it, render `<gw-extension-slot type="editorEngine" single>`. Provide a `GW_TEXT_INPUT_CONTEXT` holder of your own around it, so that the engine publishes itself to you, and set `--gw-editor-engine-field-sizing: content` if it should grow with its text. While the focus is in your holder's input, also put that input in the app's holder, which you read above your own: commands from the toolbar and the command palette only see the app's holder.

An editor engine honours `readOnly` of its holder, when the holder has it: while it is true, the engine takes no changes from the user or from `replaceSelection()`, and `setText()` still works. The app says so until boot is done ([ADR 116](adr/0116-read-only-while-booting.md)).

### Content types and property editors

The built-in [`forms`](../packages/forms/) package shows the documents of a collection as a form: the properties are the YAML front matter, and the body is below them ([ADR 112](adr/0112-content-types-and-property-editors.md), [115](adr/0115-front-matter-edited-in-place.md)). A `contentType` is data only, as in [`examples/content-types`](../examples/content-types/index.js):

```js
{
	type: 'contentType',
	alias: 'My.ContentType.Post',
	name: 'Blog post',
	meta: {
		collection: 'blog',
		label: 'blog post', // the command is "New blog post"
		filename: '{date}-{title}', // optional: each name is a property
		body: true, // the default
		properties: [
			{ key: 'title', label: 'Title', propertyEditor: 'Gw.PropertyEditor.Text' },
			{ key: 'date', label: 'Date', propertyEditor: 'Gw.PropertyEditor.Date', default: 'today' },
		],
	},
}
```

The storage has to know the collection (`storage-local.collections`). The built-in editors are `Gw.PropertyEditor.` + `Text` (`placeholder`), `MultilineText` (`placeholder`), `Number` (`min`, `max`, `step`), `Date` (`time: true` for a time too), `YesNo`, `Choice` (`options`: texts, or `{ value, label }`), `Tags` and `Rating` (`max`, 5).

Your own `propertyEditor` is an element with `value` (`undefined` is empty) and `property` (the label and the settings). It dispatches `change` after the user changed `value`. `meta.accepts` is `'string'`, `'number'`, `'boolean'`, `'strings'` or `'date'`: a value of another kind is shown as it is, and not changed. Without it, every value is given to the element. For types, point `@gewrit/forms` at `apps/editor/dist/types/forms/src/types.d.ts`. There is no module of that name at run time.

### Accessibility checks

The `accessibility` package runs every `accessibilityCheck` extension on the focused text, and lists the findings in a panel. One extension is one rule:

```js
{
	type: 'accessibilityCheck',
	alias: 'My.AccessibilityCheck.Tables',
	name: 'Tables have headers',
	api: () => import('./tables.js'),
}
```

The default export of the module gets `{ text, prose }` and returns the findings, or a Promise of them. `prose` has the length of `text`, with front matter and code covered: search it, unless the rule is about code or front matter. A finding is `{ from, to, message, repair }`: the place in the text, what is wrong and how to repair it, each as text or a `#term` key. The panel adds the line number ([ADR 149](adr/0149-accessibility-check-type.md)).

The checks run only while the panel is open: when it opens, shortly after the text changes, when another text field gets the focus and when a check is added or removed. The list appears when every one has answered, so keep a check quick, and make it give up on its own: one that never answers holds the list back. A check that sends the text to a server does so on each of these runs: say so to your users. `from` and `to` must be places in the text, or the check counts as failed. For types, point `@gewrit/accessibility` at `apps/editor/dist/types/accessibility/src/types.d.ts`. There is no module of that name at run time. [`examples/accessibility-check`](../examples/accessibility-check/index.js) is a whole package.

### Documents and storage

Documents are a package, not part of the core. Its shared API is the module `@gewrit/documents`, which the page's import map points at `documents.js`, next to `core.js` ([ADR 107](adr/0107-pure-shell.md)):

```html
<script type="importmap">
	{ "imports": { "@gewrit/core": "./core.js", "@gewrit/documents": "./documents.js" } }
</script>
```

For types, point `@gewrit/documents` at `apps/editor/dist/types/documents/src/api.d.ts`. Importing it adds the type `storageProvider` to the manifest types.

A `storageProvider` says where documents are kept. The app uses the provider with the highest weight. Its module's default export is a factory. It gets the same context as a command (`ctx.consume()` reads the settings, for example), runs once, and returns the API ([ADR 63](adr/0063-storage-provider-factory.md)):

```ts
import { GW_ANY_VERSION, GwStorageError } from '@gewrit/documents';
import type { GwStorageProviderFactory } from '@gewrit/documents';

const create: GwStorageProviderFactory = (ctx) => ({
	async collections() {
		return [{ id: 'blog', label: 'Blog' }];
	},
	async list(collection) {
		return [{ id: 'a', title: 'A' }]; // `title` is optional: without it, the list shows the id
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
	async delete(collection, id, version) {}, // the same checks as save(); throw 'not-found' when the document is gone
});
export default create;
```

A provider that cannot delete documents throws `GwStorageError('failed', …)` from `delete()`. The built-in `documents` package has a command "Delete document" (`Gw.Command.Document.Delete`). It is in the palette only while a saved document is open, asks first, and then puts a new document in the editor ([ADR 103](adr/0103-delete-a-document.md)).

Every method rejects with a `GwStorageError`, whose `kind` is `conflict`, `exists`, `not-found`, `invalid` or `failed` ([ADR 51](adr/0051-storage-provider-type.md)). The built-in provider is [`storage-local`](../packages/storage-local/) (IndexedDB, in the browser). It reads the collections from the site setting `storage-local.collections`, a list of ids separated by commas ([ADR 79](adr/0079-storage-local-collections.md)). [`storage-http`](../packages/storage-http/README.md) keeps them on a server with its HTTP API, such as [`apps/storage-php`](../apps/storage-php/README.md). A site lists it instead of `storage-local` ([ADR 125](adr/0125-a-documented-http-api.md)). A server does not have to follow that API: a back end can also be a package of its own, with a `storageProvider` that talks to its server however it likes ([ADR 78](adr/0078-storage-without-a-server-contract.md)).

Extensions do not call a provider directly. `consumeOnce(host, GW_DOCUMENT_CONTEXT)`, with the token from `@gewrit/documents`, gives the document manager: `state`, `dirty`, `text`, `view` and `loaded` (observables), `edit()`, `attach()`, `collections()`, `list()`, `open()`, `newDocument()`, `save()`, `delete()`, `discard()`, `resume()` and `cancelOpen()` ([ADR 50](adr/0050-document-manager.md)).

Text that is not saved is kept as a draft in the browser, and comes back without a question. So `open()` and `newDocument()` lose nothing, and a caller does not have to ask first. `open()` resolves to `true` when it restored a draft, `resume()` brings back a new text, and `cancelOpen()` makes an `open()` that is still reading do nothing. `open()`, `newDocument()` and `resume()` fail with a `GwStorageError` when the draft of the open text cannot be written, so catch it and show the message ([ADR 109](adr/0109-drafts.md)).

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

The value is the user's own, else the site's (`settings` in `gewrit.config.json`), else the default. `scope: 'site'` means the user cannot change it. `meta.options` limits the allowed values. `consume(GW_SETTINGS_CONTEXT)` gives the settings manager: `get(key)`, `observe(key)` and `set(key, value)` ([ADR 61](adr/0061-setting-type.md)). A value of the wrong type is ignored with a warning. There is no settings screen yet.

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

### Contexts of your own

A `context` shares one API of a package with everything inside the app. Its module's default export is a factory. It gets the same context as a command, and returns the token, the value and, optionally, a cleanup ([ADR 106](adr/0106-context-type.md)):

```js
{ type: 'context', alias: 'My.Context.Clock', name: 'Clock', api: () => import('./clock-context.js') }

// clock-context.js
import { CLOCK_CONTEXT } from './clock.js'; // createGwContext('My.Context.Clock')
export default ({ consume }) => ({ context: CLOCK_CONTEXT, value: createClock(), stop: () => {} });
```

The app creates contexts when it boots, after all packages registered and before the entry points run, highest `weight` first, so a later one can read an earlier one. One that registers later is ignored. A context can be provided once. Elements can exist before the contexts do, so consume with `subscribe: true`:

```js
new ContextConsumer(this, { context: CLOCK_CONTEXT, subscribe: true, callback: (clock) => {} });
```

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

### All extensions

The registry from `GW_EXTENSION_REGISTRY_CONTEXT` has `all()`, an observable of every manifest in the order of registration, and `packageOf(alias)`, the `name` of the package that registered it. It is `undefined` for the extensions of the core. What an entry point registers has the package of the entry point. The `colophon` package lists the enabled extensions with them, in "About Gewrit" ([ADR 141](adr/0141-enabled-extensions-dialog.md), [142](adr/0142-about-gewrit.md)).

### Random numbers

`randomInt(max)` gives a random whole number from 0 up to, but not including, `max` (1 to 2^32). Every number has the same odds, and it reads `crypto.getRandomValues()`, so it is safe for a secret ([ADR 135](adr/0135-text-packages.md)).

### Recent lists, and icons

`recentList(key, limit, isEntry, same?)` keeps the entries that were used last in `localStorage`, and gives `{ read(), remember(entry) }`. `rankByRecent(items, recent, matches)` puts the recent items first. `lucide(body)` wraps the inside of a [Lucide](https://lucide.dev) icon in an `<svg>`. Keep the Lucide notice with the icons ([ADR 98](adr/0098-shared-helpers.md)).

### Contexts and state

Shared APIs reach an element through contexts, not through singletons. `<gw-app>` provides the extension registry, the commands, the settings, the text input holder and the overlay managers, and the `documents` package provides the document manager. Read one in an element with `ContextConsumer`, or in a function with `consumeOnce(host, context)` (it throws when `host` is outside the app). Reactive values are `State<T>`; follow one with `GwObserveController`.

### Colours

The shell's colours are tokens: `--gw-bg`, `--gw-fg`, `--gw-surface` and `--gw-border`, and the accents `--gw-positive`, `--gw-warning` and `--gw-danger` for what is good, risky or wrong. Use them in your styles. The shell follows the system's light or dark scheme. A theme extension picks one by setting `--gw-color-scheme` (`light` or `dark`) on the page ([ADR 56](adr/0056-theme.md)).
