# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Gewrit is an extensible editor shell: a static client (TypeScript + Lit, built with Vite) whose core is an empty toolbar, a command palette and an extension system. Everything else is an extension. Read `docs/adr/` before changing the architecture, and `docs/roadmap.md` for the current phase.

## Commands

- `npm run dev`: Vite dev server. Documents are kept in the browser (`storage-local`). `npm run dev:examples` also loads the packages of `src/examples/`.
- `npm run test:coverage`: the same tests, with a 100% coverage gate on `src/core` and `src/packages` (not the manifest-only `index.ts` files). The report goes to `tests/coverage/`. Keep new code fully covered.
- `npm test`: Vitest. It runs `src/**/*.test.ts` in Chromium.
- `npm run test:e2e`: Playwright, against the built app. A spec that needs documents calls `seedDocuments(page)` (`tests/e2e/seed.ts`). Its output goes to `tests/results/`.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`.

## Structure

The repository root holds only configuration, docs and `tests/`. Vite's root is `src/` (`index.html`, `public/`). Unit tests sit beside their code; the rest of the tests are in `tests/` (ADR 100).

- `src/core/`: the core, with the command palette (`src/core/palette/`). Public API is the barrel `src/core/index.ts`: it exports only what an extension author uses (ADR 97).
- `src/packages/<name>/`: built-in extension packages (`textarea`, `markdown`, `theme`, `storage-local`, `documents`, `utilities`). They import from `@gewrit/core` and `@gewrit/documents` only. A relative import into `src/core` fails lint, and so does an import of a package from the core. `documents/api.ts` is the second shared module, `@gewrit/documents`: document manager, storage contract and drafts live in that package, not in the core (ADR 107). Each `index.ts` exports `name` and `extensions` (manifests only), is a build entry (`packages/<name>.js`), and is listed in `src/public/gewrit.config.json`. A new package folder needs a line there.
- `src/examples/`: example extension packages in plain JavaScript, written the way an external author would. `npm run dev:examples` loads them. `docs/extending.md` is the author guide.
- `tests/fixtures/`: the documents that unit tests (`fakeStorage()` in `src/packages/test-utils.ts`) and e2e tests (`seedDocuments()`) start with. There is no server contract: a back end is a `storageProvider` package (ADR 78).
- `tests/e2e/`: Playwright tests. `tests/e2e/serve-fixtures.ts` serves `src/examples/` and `tests/e2e/fixtures/` from another origin, so the tests load packages from a URL. `src/public/gewrit.config.json` lists the extension packages loaded at boot.
- `docs/adr/`: one short decision record per decision. Add a new ADR for a new decision; do not rewrite old ones (supersede them).

## Conventions

- Strict TypeScript. Relative imports include the `.ts` extension.
- No decorators. Elements use `static properties` and `customElements.define()`.
- Element names `gw-*`, classes `Gw*`, context tokens `GW_*_CONTEXT`, extension aliases `Gw.<Type>.<Name>`.
- Reactivity uses the core `State<T>`. Do not add RxJS. Elements follow a state with `GwObserveController`, and reach shared APIs through contexts (`createGwContext`), not singletons.
- Elements use Lit controllers directly. Do not add a base class or a mixin.
- Extension packages and the app share the two modules through an import map (`@gewrit/core` -> `core.js`, `@gewrit/documents` -> `documents.js`, built by `vite.config.ts`). Do not bundle a second copy of either into a package.
- Public API changes need an update to `docs/extending.md`. `npm run build` emits the declarations to `dist/types/`.
- Do not depend on `@umbraco-cms/backoffice` or copy its code. It is a source of ideas only.
- Code ported from Scratchpad keeps its ISC notice.
- Tabs for indentation (Prettier). Run `npm run format` before committing.
