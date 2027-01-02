# Changelog

What changed in each version. The reasons are in [`docs/adr/`](docs/adr/), and what comes next is in the [roadmap](docs/roadmap.md).

Up to version 0.7.0 the work was planned in numbered phases, and some ADRs refer to them.

## Unreleased

- The accessibility checks are extensions of a new type, `accessibilityCheck`, so other packages can add their own. `examples/accessibility-check` has one ([ADR 149](docs/adr/0149-accessibility-check-type.md)).
- A guide to [writing accessible documents](docs/accessible-writing.md).
- `GwTextInputApi.revealSelection()`, which an engine can offer, scrolls to the selection.
- "Check accessibility" lists, in a panel beside the text, images without alt text, headings that skip a level and vague link text. It is in a new `accessibility` package ([ADR 148](docs/adr/0148-accessibility-check.md)).
- `media` asks for alt text after it inserts an image that has none ([ADR 147](docs/adr/0147-alt-text-message.md)).
- `markdown` has "Heading" (`Ctrl+K H`), which takes the selected lines to level 2, 3, 4 and back to plain text ([ADR 146](docs/adr/0146-heading-command.md)).
- A page about [accessibility](.github/ACCESSIBILITY.md): the target, the known gaps and what was tested.
- In Windows high contrast mode, only the active row of the command palette has a border.
- The borders and the accent colours have more contrast, for WCAG 2.2 AA: `--gw-border`, `--gw-positive`, `--gw-warning` and `--gw-danger` have new values ([ADR 145](docs/adr/0145-colour-contrast.md)).
- Dialogs have an accessible name, from `meta.label` of the `modal` manifest, or else its `name` ([ADR 144](docs/adr/0144-dialogs-have-a-name.md)).
- Tab and Shift+Tab move the focus: the editor no longer indents with them, and "Insert indent" and `GwTextInputApi.editing` are gone. "Indent line" and "Unindent line" are also on `Ctrl+K Right` and `Ctrl+K Left` ([ADR 143](docs/adr/0143-tab-moves-the-focus.md)).
- "About Gewrit", in the command palette, shows the version, the links and the licences, and lists every extension by package, from a new `colophon` package ([ADR 142](docs/adr/0142-about-gewrit.md)). The registry has `all()` and `packageOf()` ([ADR 141](docs/adr/0141-enabled-extensions-dialog.md)).
- `markdown` has "Unordered list" (`Ctrl+K 8`), "Ordered list" (`Ctrl+K 7`) and "Quote" (`Ctrl+K .`), which put their markers on the selected lines and take them off ([ADR 140](docs/adr/0140-lists-and-quotes.md)).
- `markdown` has "Code" (`Ctrl+E`): backticks around a text, or a fence around lines. The same key takes it off ([ADR 139](docs/adr/0139-markdown-code.md)).

## 0.10.0 (01-01-2027)

- `markdown` has "Insert link" (`Ctrl+K L`). A URL that is pasted over selected text makes a Markdown link, and `Ctrl+Shift+V` pastes it plain ([ADR 138](docs/adr/0138-markdown-links.md)).

## 0.9.0 (31-12-2026)

- A new README, a [user guide](docs/using.md), a first extension at the top of the author guide, and `CONTRIBUTING.md` and `SECURITY.md`.
- Gewrit is now described as "A minimalist, local-first place to write. Everything else is an extension." ([ADR 137](docs/adr/0137-identity-wording.md)).
- The GitHub Pages demo opens with a short tour, and has sample content types and a button to the repository (`examples/demo`). `vite build --mode demo` builds it.
- A version tag makes a draft release with `gewrit-<version>.zip`: the built editor and the two PHP servers. The install needs no build.
- The example packages `hello` and `greeter` are now `examples/basic` and `examples/advanced`.
- `headerItem`, `toolbarItem` and `footerItem` keep their names, and the guide says what belongs in each ([ADR 132](docs/adr/0132-region-names-stay.md)).
- `conditions` are the only gate on a command: `isEnabled()`, `GwPaletteRow.enabled` and `GwCommandController.enabled` are gone, and a command that cannot run is hidden, not dimmed. `textInputCommand()` now needs the condition `Gw.Condition.TextInputAvailable` ([ADR 133](docs/adr/0133-conditions-are-the-only-gate.md)).
- A new extension type, `group`, keeps commands, toolbar items, header items and footer items together, under a heading in the command palette and the keyboard shortcuts dialog. The built-in commands are in groups for Markdown, Documents, Insert and Transform ([ADR 134](docs/adr/0134-group-type.md)).
- The `utilities` package is now two: `text-insert`, and `text-transform` (Base64, sort and shuffle lines), which the default app does not load. The commands, settings and some labels have new names, and saved values of `utilities.*` settings are lost. The core exports `randomInt()` ([ADR 135](docs/adr/0135-text-packages.md)).
- `text-transform` converts the selection to UPPER CASE (`Ctrl+Shift+U`) or lower case (`Ctrl+U`) ([ADR 136](docs/adr/0136-case-commands.md)).

## 0.8.0 (29-12-2026)

- A keyboard shortcuts dialog, on `Ctrl+K Ctrl+S`, in a new `shortcuts` package ([ADR 130](docs/adr/0130-keyboard-shortcuts-dialog.md)).
- The command palette has a thin scrollbar, and its search field has the focus ring of the app.
- "Open document" is on `Ctrl+O`, not `Ctrl+P` ([ADR 131](docs/adr/0131-open-document-on-mod-o.md)).

### Documents

- Front matter after a byte order mark is read, so a form no longer adds a second block above it.
- Discard and Reload keep your text when the document cannot be read again.
- Typing is no longer replaced by the text of another tab before it is kept as a draft.
- A document that you open while another is deleted stays open.
- When the URL hash returns to the open document, a slower open is cancelled. `GwDocumentManager` has a new `cancelOpen()`.
- One collection that fails no longer hides the documents of the others.
- The titles of unsaved documents list each collection once.
- Two installs on one site no longer send their tab messages to each other. They still share stored data.

### Storage and media

- Requests to the storage and media servers give up after 30 seconds, and uploads after 180. A second Save while saving says so.
- `storage-local` does not reuse the version of a deleted document for a new one with the same id.
- `apps/storage-php` locks the folder while it writes or deletes, in a `.gewrit-lock` file.
- `apps/storage-php` writes each document in one step, and keeps symlinks.
- The sample `.htaccess` of `apps/storage-php` keeps the editor out of frames.

### CI

- The actions are pinned to commits and updated by Dependabot, and the jobs can only read unless they need more.

## 0.7.0 (29-12-2026)

### Phase 18: browser storage

- `storage-local` keeps its documents in IndexedDB ([ADR 129](docs/adr/0129-documents-in-indexeddb.md)). There is no migration, so documents from before this change no longer show.

### Phase 17: media library

- A PHP media server, `apps/media-php` ([ADR 126](docs/adr/0126-media-server.md)), and the `media` package with a panel, paste and drop ([ADR 127](docs/adr/0127-images-in-the-text.md)).
- Panels are back in the core ([ADR 128](docs/adr/0128-panels-return.md)). Version 0.3.0 had removed them.

### Phase 16: use on a live site

- The blog posts of a site are edited with Gewrit, on the computer and on the live host.
- The build uses relative URLs, so that it works from a folder of a site.

## 0.6.0 (29-12-2026)

### Phase 15: PHP storage server

- `apps/storage-php` keeps documents as text files, and the `storage-http` package talks to it ([ADR 123](docs/adr/0123-php-storage-server.md)) over a documented HTTP API ([ADR 125](docs/adr/0125-a-documented-http-api.md)).
- The web server does the login ([ADR 124](docs/adr/0124-the-web-server-does-the-login.md)).

## 0.5.0 (28-12-2026)

### Naming pass

- One meaning per word: `editorEngine` and text input ([ADR 117](docs/adr/0117-editor-engine-and-text-input.md)), properties ([ADR 120](docs/adr/0120-content-types-have-properties.md)), arguments and handles ([ADR 121](docs/adr/0121-args-and-handles.md)).
- The workspace is the top level ([ADR 118](docs/adr/0118-workspace-as-the-top-level.md)). `textarea` is now `text` ([ADR 119](docs/adr/0119-text-package-and-empty-workspace.md)).

### Phase 14: workspace

- The `forms` package edits front matter as a form ([ADR 112](docs/adr/0112-content-types-and-property-editors.md), [115](docs/adr/0115-front-matter-edited-in-place.md)).
- New core type `workspace` ([ADR 114](docs/adr/0114-workspace-type.md)). The document manager holds the text ([ADR 113](docs/adr/0113-the-manager-holds-the-text.md)).

### Phase 13: monorepo

- npm workspaces: the app is in `apps/`, the core and the built-in extensions are in `packages/` ([ADR 111](docs/adr/0111-npm-workspaces.md)).

## 0.4.0 (28-12-2026)

### Phase 12: a pure shell

- The core is an editor shell. Documents and storage are in the `documents` package ([ADR 107](docs/adr/0107-pure-shell.md)), and documents are plain text ([ADR 108](docs/adr/0108-plain-text-documents.md)).
- Unsaved text is kept as drafts ([ADR 109](docs/adr/0109-drafts.md)), and tabs stay in step ([ADR 110](docs/adr/0110-tabs-in-step.md)).
- A package can provide a shared API with the `context` type ([ADR 106](docs/adr/0106-context-type.md)). Start-up failures show on the page ([ADR 104](docs/adr/0104-start-up-failures.md)).

## 0.3.0 (21-12-2026)

### Consistency pass

- The command palette is part of the core ([ADR 94](docs/adr/0094-palette-in-core.md)), and the public API holds only what authors use ([ADR 97](docs/adr/0097-host-context-and-public-api.md)).
- Panels and other unused mechanisms are removed ([ADR 93](docs/adr/0093-remove-unused-mechanisms.md)).
- A document can be deleted ([ADR 103](docs/adr/0103-delete-a-document.md)). `peek()` shows its message in the footer ([ADR 102](docs/adr/0102-status-in-the-footer.md)).
- Accessibility of the palette ([ADR 101](docs/adr/0101-palette-accessibility.md)).

## 0.2.0 (21-12-2026)

### Phase 11: command palette

- A command palette lists every command and opens documents ([ADR 83](docs/adr/0083-palette-source-and-palette-package.md)). It is the entry point ([ADR 88](docs/adr/0088-palette-is-the-entry-point.md)).
- The menu and the document browser are removed ([ADR 89](docs/adr/0089-remove-the-menu.md), [91](docs/adr/0091-remove-the-document-browser.md)).

## 0.1.0 (21-12-2026)

### Phase 10: storage and boot review

- No server contract: a back end is a `storageProvider` package ([ADR 78](docs/adr/0078-storage-without-a-server-contract.md)).

### Phase 9: menu

- A menu of commands ([ADR 76](docs/adr/0076-menu.md)), removed in 0.2.0, and more tools in `utilities` ([ADR 77](docs/adr/0077-more-utilities.md)).

### Phase 8: navigation and editing

- The document is in the URL hash ([ADR 71](docs/adr/0071-url-hash.md)), with header and footer slots ([ADR 72](docs/adr/0072-header-and-footer-slots.md)).
- Better lists and indent ([ADR 74](docs/adr/0074-lists-and-multi-line-indent.md)), and the `utilities` package ([ADR 75](docs/adr/0075-utilities-package.md)).

### Phase 7: conditions and chords

- Conditions on manifests ([ADR 67](docs/adr/0067-conditions.md)), shortcuts without focus ([ADR 69](docs/adr/0069-keybindings-without-focus.md)) and chords ([ADR 70](docs/adr/0070-chords.md)).

### Phase 6: entry points and settings

- The `entryPoint` and `setting` types ([ADR 60](docs/adr/0060-entry-point.md), [61](docs/adr/0061-setting-type.md)).

### Phase 5: built-in extensions

- Text editor, Markdown, theme, documents and storage packages, loaded like any other package ([ADR 47](docs/adr/0047-built-in-packages.md)).

### Phase 4: extension API

- Packages load from `gewrit.config.json` ([ADR 33](docs/adr/0033-package-loading.md)) and share the core by an import map ([ADR 46](docs/adr/0046-core-import-map.md)).
- The manifest types and public APIs ([ADR 32](docs/adr/0032-manifest-type-map.md), [37](docs/adr/0037-commands.md)). The author guide is [`extending.md`](docs/extending.md).

### Phase 3: core primitives and shell

- Controllers, observables, contexts and the extension registry ([ADR 24](docs/adr/0024-extension-registry.md)), and the shell regions ([ADR 29](docs/adr/0029-overlay-hosts.md)).

### Phase 2: project setup

- Vite, TypeScript, Lit, Vitest, Playwright and CI.

### Phase 1: name

- Gewrit ([ADR 1](docs/adr/0001-name.md)).
