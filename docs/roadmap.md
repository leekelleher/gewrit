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

## Phase 4: extension API

- Package loading from `gewrit.config.json`, plus conditions and kinds. (Weights moved to Phase 3.) Remove the sandbox package.
- Manifest types and their public APIs (`openModal()`, notification peek and stay): `command`, `toolbarItem`, `keybinding`, `modal`, `panel`, `localization` and `storageProvider`.
- The editor contract (`GW_EDITOR_CONTEXT`), the notification API and `openModal()`.
- Localization (English only).
- The manifest types are exported for extension authors, and the API is documented.

**Exit:** an external package loaded from a URL adds a command with a toolbar button and a shortcut.

## Phase 5: built-in extensions

- `textarea`: the plain editor engine, which provides `GW_EDITOR_CONTEXT`.
- `markdown`: Ctrl+B and Ctrl+I, list continuation and indent, ported from Scratchpad's `app/editor.js` (ISC notice kept).
- `theme`: light and dark mode.
- `storage-local` and `storage-http` (against the MSW mock).
- `document-browser`: a drawer modal that lists collections and files, plus the New and Save commands, the dirty state and conflict errors.

**Exit:** the feature set of the md-editor prototype works in Gewrit against the mock API.

## Later (to assess)

- Utility commands: insert date/time, generate UUID.
- A CodeMirror 6 engine with Markdown highlighting, behind the editor contract.
- A Markdown preview panel and a command palette.
- A PHP reference server that passes the OpenAPI contract.
- A front matter editor, media upload and custom schemas.
- Using Gewrit on leekelleher.com.
