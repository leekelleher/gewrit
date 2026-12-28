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

**Exit:** an external package loaded from a URL adds a command with a toolbar button and a shortcut. The end-to-end test loads `src/examples/hello` from another origin.

## Phase 5: built-in extensions — done

- Built-in packages load by URL, like any other package ([ADR 47](adr/0047-built-in-packages.md)): `textarea`, `markdown`, `theme`, `storage-http`, `storage-local` and `documents`.
- `textarea` is the plain editor engine. The editor contract gained a selection setter, the engine's element and an edit mode ([ADR 49](adr/0049-editor-contract-additions.md)). `markdown` has Ctrl+B and Ctrl+I, indent, and lists that continue, ported from Scratchpad. Its keys were scoped to the editor ([ADR 48](adr/0048-keybinding-scope.md)), and use a condition since Phase 7.
- The `storageProvider` type, with an HTTP and a browser provider ([ADR 51](adr/0051-storage-provider-type.md), [52](adr/0052-storage-http.md), [57](adr/0057-storage-local.md)), and a core document manager ([ADR 50](adr/0050-document-manager.md)).
- `documents` has a drawer to browse and open documents, New and Save, the ids of new documents ([ADR 53](adr/0053-new-document-id.md)) and save conflicts ([ADR 54](adr/0054-save-conflicts.md)). Unsaved changes are guarded with a core `confirm()` ([ADR 55](adr/0055-confirm.md)).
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

## Phase 8: navigation and editing — done

- The document is in the URL hash (`#collection/id`): a reload or a link opens it, and Back and Forward switch documents ([ADR 71](adr/0071-url-hash.md)).
- New slot types `headerItem` and `footerItem`. The header names the open document, with a mark for unsaved changes. The pending chord is a footer item ([ADR 72](adr/0072-header-and-footer-slots.md), [73](adr/0073-chord-status-footer-item.md)).
- Enter on an empty list item ends the list. Indent, unindent and Tab work on every selected line ([ADR 74](adr/0074-lists-and-multi-line-indent.md)).
- The `utilities` package inserts the date and time (`Mod+K D`) and a UUID (`Mod+K U`) ([ADR 75](adr/0075-utilities-package.md)).

**Exit:** the end-to-end tests cover the hash, the header, list ending, multi-line indent and the utilities chords (`navigation`).

## Phase 9: menu — done, removed in Phase 11

- New type `menuItem`: any package adds an entry to a menu panel ([ADR 76](adr/0076-menu.md)).
- The `menu` package adds the panel and a toolbar button. An entry shows the shortcut of its command, and the focus returns to the editor after it ran.
- `utilities` has an entry for each of its commands.
- Follow-up: more tools from Scratchpad in `utilities`: password, passphrase, Base64 encode and decode, sort and shuffle ([ADR 77](adr/0077-more-utilities.md)). Left out: JSON format, JWT decode, HTML format, copy as HTML and write-good.

**Exit:** the end-to-end tests cover the menu (`menu`).

## Phase 10: storage and boot review — done

- No server contract: OpenAPI, MSW and `storage-http` are gone. A back end is a `storageProvider` package ([ADR 78](adr/0078-storage-without-a-server-contract.md)).
- `storage-local` is the default. It reads its collections from the site setting `storage-local.collections` ([ADR 79](adr/0079-storage-local-collections.md)).
- `app.boot(config)` runs the boot steps ([ADR 80](adr/0080-app-boot.md)).
- Tests: a fake in-memory provider for unit tests, and localStorage seeds for end-to-end tests, from `tests/fixtures/`.

**Exit:** all tests pass on `storage-local` with seeded documents, and no code mentions MSW or OpenAPI.

## Phase 11: command palette — done

- A command has a label and an icon, and the toolbar and menu items fall back to them ([ADR 81](adr/0081-command-label-and-icon.md)).
- `GwCommandController` in core: the toolbar button and the menu entry share it ([ADR 82](adr/0082-command-controller.md)).
- New type `paletteSource` and the `palette` package: `Mod+Shift+P` and `F1` list every command, `Mod+P` finds documents ([ADR 83](adr/0083-palette-source-and-palette-package.md)).
- `documents` remembers the documents that were opened last, and shows them first ([ADR 84](adr/0084-recent-documents.md)).
- The palette lists commands in the order of their manifests, and the ones chosen last first, in a group of their own ([ADR 85](adr/0085-palette-command-order-and-recents.md), [86](adr/0086-palette-groups.md)).
- The palette sits near the top and closes on a click outside it: a `top` layout and `lightDismiss` for modals ([ADR 87](adr/0087-modal-top-layout-and-light-dismiss.md)).
- The palette is the entry point: the document, theme and menu toolbar buttons are gone ([ADR 88](adr/0088-palette-is-the-entry-point.md)).
- The document browser drawer is removed: the palette opens documents ([ADR 91](adr/0091-remove-the-document-browser.md)).
- `document-browser` is now `documents` ([ADR 92](adr/0092-rename-document-browser-to-documents.md)).
- The commands list starts with the recent documents ([ADR 90](adr/0090-recent-documents-in-the-commands-list.md)).
- The `menu` package and the `menuItem` type are removed: the palette is the one list of commands ([ADR 89](adr/0089-remove-the-menu.md)).
- Version 0.2.0 (Phases 1–10 are tagged 0.1.0).

### Consistency pass (after Phase 11)

The app was reviewed as a whole.

- The command palette is part of the core: `openPalette(ctx, prefix)`, and the `documents` package owns the documents mode ([ADR 94](adr/0094-palette-in-core.md)).
- `conditions` is on the types that honour it, and now also on `command`, `paletteSource` and `entryPoint` ([ADR 96](adr/0096-conditions-on-more-types.md)).
- The modal and notification managers share one entry list, and `isModalOpen()` replaces the modal manager context in the public API ([ADR 95](adr/0095-overlay-list-and-is-modal-open.md)).
- `GwCommandContext` is now `GwHostContext`, and the barrel exports only what authors use ([ADR 97](adr/0097-host-context-and-public-api.md)).
- Core exports the helpers that the packages copied: `editorCommand`, `applyEdit`, `recentList`, `rankByRecent` ([ADR 98](adr/0098-shared-helpers.md)).
- The accents are tokens: `--gw-positive`, `--gw-warning`, `--gw-danger` ([ADR 99](adr/0099-colour-tokens-for-accents.md)).
- Both examples are palette-first, and the greeter has a palette source.
- Panels, the `drawer` layout, `meta.sorted`, setting labels, `reset()` and `focusEditor` are removed ([ADR 93](adr/0093-remove-unused-mechanisms.md)).
- The tests are in `tests/`, and the examples are in `src/examples/` so the dev server can run them (`npm run dev:examples`) ([ADR 100](adr/0100-tests-directory-and-examples-under-src.md)).
- The palette has PageUp and PageDown, a count of rows for screen readers, and an axe check ([ADR 101](adr/0101-palette-accessibility.md)).
- `peek()` shows its message in a status at the right of the footer, and the name of the document is at the left ([ADR 102](adr/0102-status-in-the-footer.md)).
- A document can be deleted: `delete()` is on the storage contract, and "Delete document" is in the palette ([ADR 103](adr/0103-delete-a-document.md)).

**Exit:** the end-to-end tests cover the palette (`palette`), the palette source of the greeter (`settings`), the deletion of a document (`documents`) and an axe check of the palette (`accessibility`). Version 0.3.0.

## Phase 12: a pure shell — done

- The core is an editor shell. The document manager, the storage contract, the `storageProvider` type, the page title and the unload guard are in the `documents` package, which shares them as `@gewrit/documents` ([ADR 107](adr/0107-pure-shell.md)).
- New type `context`: a package provides a shared API of its own ([ADR 106](adr/0106-context-type.md)).
- Documents are plain text. A new document is empty, and the user types its filename. The blog template and both front matter parsers are gone ([ADR 108](adr/0108-plain-text-documents.md)).
- Unsaved text is kept as drafts, and no switch asks a question ([ADR 109](adr/0109-drafts.md)).
- Tabs with the same text stay in step ([ADR 110](adr/0110-tabs-in-step.md)).
- A failed package or a broken configuration shows on the page ([ADR 104](adr/0104-start-up-failures.md)), and settings follow a change in another tab ([ADR 105](adr/0105-settings-in-two-tabs.md)).

**Exit:** the end-to-end tests cover drafts (`drafts`), two tabs (`tabs`) and the start-up failures (`failures`). Version 0.4.0.

## Phase 13: monorepo — done

- npm workspaces: the editor is in `apps/editor`, and the core and the built-in extensions are packages in `packages/` ([ADR 111](adr/0111-npm-workspaces.md)).
- The examples are in `examples/`, and the end-to-end tests are in `apps/editor/tests/`.
- A PHP app will sit in `apps/` and stand alone, so it can move to its own repository later.

**Exit:** the tests of Phase 12 pass with no change in behaviour. The phase changed the repository only, so it has no version of its own.

## Phase 14: workspace — done

- A `forms` package: `contentType` and `propertyEditor`, eight property editors, and a "New …" command for each content type ([ADR 112](adr/0112-content-types-and-property-editors.md)). [`examples/content-types`](../examples/content-types/index.js) has a blog post, a jigsaw puzzle and a movie review.
- The document manager holds the text, and views show it ([ADR 113](adr/0113-the-manager-holds-the-text.md)).
- New core type `workspace` ([ADR 114](adr/0114-workspace-type.md)).
- A form changes only the keys that the user edits ([ADR 115](adr/0115-front-matter-edited-in-place.md)). "Edit as text" and "Edit as form" are in the palette.

**Exit:** the end-to-end tests cover the forms (`forms`), with an axe check of one. Version 0.5.0.

### Naming pass (after Phase 14)

- One meaning per word: `editorEngine` and text input ([ADR 117](adr/0117-editor-engine-and-text-input.md)), properties ([ADR 120](adr/0120-content-types-have-properties.md)), and arguments and handles ([ADR 121](adr/0121-args-and-handles.md)).
- The workspace is the top level ([ADR 118](adr/0118-workspace-as-the-top-level.md), [122](adr/0122-stable-host-and-status-region.md)).
- `textarea` is now `text`, and the core has an empty workspace ([ADR 119](adr/0119-text-package-and-empty-workspace.md)).
- Part of version 0.5.0.

## Phase 15: PHP storage server — done

- `apps/storage-php` keeps documents as text files, and the `storage-http` package talks to it ([ADR 123](adr/0123-php-storage-server.md)). The API is documented, so that another server can follow it ([ADR 125](adr/0125-a-documented-http-api.md)).
- Apache does the login ([ADR 124](adr/0124-the-web-server-does-the-login.md)).
- SQLite and copies moved to "Later": the first site needs neither.

**Exit:** the end-to-end tests cover the HTTP API (`storage-php-api`) and the editor with the server (`storage-http`). Version 0.6.0.

## Next phases

Each phase gets its own planning session when it starts.

The numbers changed on 28-12-2026: ADR 78 means Phase 15, and ADR 108 means Phase 14. Later that day, the media library and leekelleher.com swapped places, so ADR 124 means Phase 17.

| #   | Phase                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------- |
| 16  | Using Gewrit on leekelleher.com                                                                                 |
| 17  | Media library                                                                                                   |
| 18  | Browser storage: IndexedDB, backup, offline                                                                     |
| 19  | A CodeMirror 6 `editorEngine` with Markdown highlighting (behind the editor contract), a Markdown preview panel |

### Phase 16: leekelleher.com

- The blog posts of the site are edited with Gewrit: first on the computer, then on the live host. The whole file is text, with no content type.
- The build uses relative URLs, so that it works from a folder of a site.
- To do: check the host (PHP version, login, `PUT` and `DELETE`), download the live posts, and upload.

### Phase 17: media library

- A separate PHP app with a JSON API: list, upload, delete. No code editing and no default login. It uses the Apache login of Phase 15 ([ADR 124](adr/0124-the-web-server-does-the-login.md)).
- It uses a small library or PHP's own functions. Candidate: [bulletproof](https://github.com/samayo/bulletproof) (MIT). Check that it is maintained first. Considered: [class.upload.php](https://github.com/verot/class.upload.php) (GPL-2.0), [chunkcrate](https://github.com/gaupalawes/chunkcrate) (a full file manager with a code editor).
- A Gewrit package has the picker modal, paste and drop in the editor, and a media property editor.

### Phase 18: browser storage

- `storage-local` moves its documents to IndexedDB, and copies the old ones over once. Drafts stay in `localStorage`, because they are written while the page closes.
- Backup and import of all documents, from the palette.
- Offline use and install: a service worker, a web app manifest and `navigator.storage.persist()`.

## Later (to assess)

- A settings screen that renders the `setting` manifests.
- A pass over the `gw-command-palette` element and the footer by hand with a screen reader (NVDA or Narrator). The keys, the count and an axe check are done ([ADR 101](adr/0101-palette-accessibility.md), [102](adr/0102-status-in-the-footer.md)).
- Fewer concepts: `headerItem` and the header row, `conditions` next to `isEnabled`, and two ways to evaluate a condition.
- The size of the documentation.
- A SQLite or MySQL/MariaDB store for the PHP server, behind a store interface.
- Copies: after a save or delete on the main storage provider, the document manager repeats it on the others, one way. A failed copy shows a message and does not block.
- A login in the app, if the plain prompt of HTTP Basic is not enough.
- Repeated groups of fields in a content type.
- A form for the blog posts of leekelleher.com. Its `pagenode.php` does not read real YAML: it keeps quotes, reads tags only as `a, b`, and 16 posts are not valid YAML.
- Separate repositories for the PHP apps.
