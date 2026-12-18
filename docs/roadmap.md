# Roadmap

The foundations come first. Gewrit is not meant to be used on a real website until the architecture is stable. Each phase gets its own planning session when it starts.

Decisions are recorded in [`docs/adr/`](adr/).

## Phase 1: name — done

Gewrit ([ADR 1](adr/0001-name.md)).

## Phase 2: project setup — done

- Vite, TypeScript (strict) and Lit.
- Vitest in browser mode, plus Node tests for the mock API, and Playwright for end-to-end tests.
- ESLint (with the rule that keeps packages out of `src/core`), Prettier and GitHub Actions CI.
- `src/api/openapi.yaml` v0 and an MSW mock of it.
- `State<T>`, the first core primitive.
- An empty `<gw-app>` shell with a toolbar row.

## Phase 3: core primitives and shell — done

- Primitives ([ADRs 20–25](adr/)): Lit controllers as the host, `GwObserveController`, `Observable` and `select`, contexts on `@lit/context`, and the extension registry (with weight order, [ADR 27](adr/0027-weight.md)).
- Shell regions: `gw-extension-slot` fills the toolbar and the editor. The modal, panel and notification hosts have internal managers ([ADR 29](adr/0029-overlay-hosts.md)).
- A 100% coverage gate on `src/core` ([ADR 30](adr/0030-coverage-gate.md)), and a dev-only sandbox package that shows every region ([ADR 31](adr/0031-sandbox-package.md)).

**Exit:** the shell renders slots from registered manifests, and the primitives have full unit-test coverage.

## Phase 4: extension API — done

- Package loading from `gewrit.config.json` ([ADR 33](adr/0033-package-loading.md), [34](adr/0034-manifests-only-packages.md)), and the core shared with external packages by an import map ([ADR 46](adr/0046-core-import-map.md)).
- Manifest types by a merged type map ([ADR 32](adr/0032-manifest-type-map.md)): `command`, `toolbarItem`, `keybinding`, `icons`, `modal`, `panel`, `editor` and `localization` ([ADR 37–45](adr/)).
- Public APIs: commands by alias, keybindings, `openModal()`, `openPanel()` and `togglePanel()`, `peek()` and `stay()`.
- The editor contract and its holder ([ADR 44](adr/0044-editor-context.md)), and English localization ([ADR 45](adr/0045-localization.md)).
- The sandbox package is removed. The author guide is [`extending.md`](extending.md), with [`examples/hello`](../examples/hello/index.js) and emitted declarations in `dist/types/`.
- Deferred: conditions (done in Phase 7, [ADR 35](adr/0035-no-conditions-yet.md)) and kinds ([ADR 36](adr/0036-no-kinds-yet.md)). The `storageProvider` type moved to Phase 5, next to its first users.

**Exit:** an external package loaded from a URL adds a command with a toolbar button and a shortcut. The end-to-end test loads `examples/hello` from another origin.

## Phase 5: built-in extensions — done

- Built-in packages load by URL, like any other package ([ADR 47](adr/0047-built-in-packages.md)): `textarea`, `markdown`, `theme`, `storage-http`, `storage-local` and `document-browser`.
- `textarea` is the plain editor engine. The editor contract gained a selection setter, the engine's element and an edit mode ([ADR 49](adr/0049-editor-contract-additions.md)). `markdown` has Ctrl+B and Ctrl+I, indent, and lists that continue, ported from Scratchpad. Its keys were scoped to the editor ([ADR 48](adr/0048-keybinding-scope.md)), and use a condition since Phase 7.
- The `storageProvider` type, with an HTTP and a browser provider ([ADR 51](adr/0051-storage-provider-type.md), [52](adr/0052-storage-http.md), [57](adr/0057-storage-local.md)), and a core document manager ([ADR 50](adr/0050-document-manager.md)).
- `document-browser` has a drawer to browse and open documents, New and Save, the ids of new documents ([ADR 53](adr/0053-new-document-id.md)) and save conflicts ([ADR 54](adr/0054-save-conflicts.md)). Unsaved changes are guarded with a core `confirm()` ([ADR 55](adr/0055-confirm.md)).
- `theme` toggles light and dark mode ([ADR 56](adr/0056-theme.md)). Built-in text is localized ([ADR 59](adr/0059-localized-text.md)).
- The coverage gate covers the packages too ([ADR 58](adr/0058-coverage-gate-packages.md)).
- Left for later, from the prototype: the URL hash (`#collection/id`), and a visible document name in the header. The page title shows the name and the unsaved marker.

**Exit:** the feature set of the md-editor prototype works in Gewrit against the mock API (end-to-end tests: `editor`, `documents` and `theme`).

## Phase 6: entry points and package settings — done

- `entryPoint`: a package runs code at boot, and can register extensions that go away with it ([ADR 60](adr/0060-entry-point.md), supersedes 34).
- `setting`: packages declare settings. The site sets values in `gewrit.config.json`, and the user's own values win for `scope: 'user'` ([ADR 61](adr/0061-setting-type.md), [62](adr/0062-config-settings.md)). There is no settings screen yet.
- A storage provider module exports a factory that gets a context ([ADR 63](adr/0063-storage-provider-factory.md)).
- `theme` applies its scheme in an entry point, from the setting `theme.scheme` ([ADR 64](adr/0064-theme-setting.md)). `storage-http` reads its URL from `storage-http.url` ([ADR 65](adr/0065-storage-http-url.md)).
- [`examples/greeter`](../examples/greeter/index.js) shows a setting and an entry point, loaded from another origin.

**Exit:** a package loaded from a URL declares a setting and an entry point, and the end-to-end tests cover them (`settings`).

## Phase 7: conditions, shortcuts without focus, chords — done

- `condition`: any manifest can list `conditions`. Slots and keybindings honour them. Core has `Gw.Condition.EditorFocused` and `Gw.Condition.Setting` ([ADR 67](adr/0067-conditions.md)). `keybinding.meta.scope` is gone ([ADR 68](adr/0068-keybinding-conditions.md)).
- Shortcuts work while nothing has the focus ([ADR 69](adr/0069-keybindings-without-focus.md)).
- Chords of two steps, with the pending step in the footer ([ADR 70](adr/0070-chords.md)).
- The editor contract has the observable `editing` instead of `isEditing()` ([ADR 49](adr/0049-editor-contract-additions.md), amended).
- [`examples/greeter`](../examples/greeter/index.js) adds a toolbar button that depends on a setting, and a chord.

**Exit:** a package loaded from a URL adds a conditional toolbar button and a chord, and the end-to-end tests cover them (`conditions`).

## Next phases

Each phase gets its own planning session when it starts.

| #   | Phase                                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8   | Navigation and editing: the URL hash (`#collection/id`: reload and links reopen a document, back and forward switch), a visible document name and unsaved marker in the header, Enter on an empty list item ends the list, indent and unindent for several lines, utility commands (insert date/time, generate UUID) |
| 9   | A CodeMirror 6 engine with Markdown highlighting (behind the editor contract), a Markdown preview panel, a command palette                                                                                                                                                                                           |
| 10  | A PHP reference server that passes the OpenAPI contract                                                                                                                                                                                                                                                              |
| 11  | A front matter editor, media upload, custom schemas                                                                                                                                                                                                                                                                  |
| 12  | Using Gewrit on leekelleher.com                                                                                                                                                                                                                                                                                      |

## Later (to assess)

- Kinds (deferred from Phase 4, [ADR 36](adr/0036-no-kinds-yet.md)): there is no consumer yet.
- A settings screen that renders the `setting` manifests.
