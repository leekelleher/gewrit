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
- Deferred: conditions ([ADR 35](adr/0035-no-conditions-yet.md)) and kinds ([ADR 36](adr/0036-no-kinds-yet.md)). The `storageProvider` type moved to Phase 5, next to its first users.

**Exit:** an external package loaded from a URL adds a command with a toolbar button and a shortcut. The end-to-end test loads `examples/hello` from another origin.

## Phase 5: built-in extensions

- `textarea`: the plain editor engine, which provides `GW_EDITOR_CONTEXT`.
- `markdown`: Ctrl+B and Ctrl+I, list continuation and indent, ported from Scratchpad's `app/editor.js` (ISC notice kept).
- `theme`: light and dark mode.
- The `storageProvider` manifest type ([ADR 10](adr/0010-storage-providers.md)), with `storage-local` and `storage-http` (against the MSW mock).
- `document-browser`: a drawer modal that lists collections and files, plus the New and Save commands, the dirty state and conflict errors.

**Exit:** the feature set of the md-editor prototype works in Gewrit against the mock API.

## Later (to assess)

- Conditions and kinds (deferred from Phase 4), and an `entryPoint` type for packages that need to run code at load.
- Shortcuts that work when nothing in the app has the focus, and shortcut chords.
- Utility commands: insert date/time, generate UUID.
- A CodeMirror 6 engine with Markdown highlighting, behind the editor contract.
- A Markdown preview panel and a command palette.
- A PHP reference server that passes the OpenAPI contract.
- A front matter editor, media upload and custom schemas.
- Using Gewrit on leekelleher.com.
