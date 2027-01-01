# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Gewrit: "A minimalist, local-first place to write. Everything else is an extension." It is a static client (TypeScript + Lit, built with Vite) whose core is an empty workspace, a command palette and an extension system (ADR 137). Read `docs/adr/` before changing the architecture, and `docs/roadmap.md` for current and planned work.

## Commands

- `npm run dev`: Vite dev server. Documents are kept in the browser (`storage-local`). `npm run dev:examples` also loads the packages of `examples/`.
- `npm run test:coverage`: the same tests, with a 100% coverage gate on `packages/*/src` (not `test-utils`, the manifest-only `extension.ts` files or the core barrels). The report goes to `coverage/`. Keep new code fully covered.
- `npm test`: Vitest. It runs `packages/*/src/**/*.test.ts` in Chromium.
- `npm run test:e2e`: Playwright, against the built app. A spec that needs documents calls `seedDocuments(page)` (`apps/editor/tests/e2e/seed.ts`). Its output goes to `apps/editor/tests/results/`. It needs `php` (8.6) on the path, for the specs of `apps/storage-php` and `apps/media-php`.
- `npm run screenshots`: the pictures of the README (`docs/images/`), made from the demo build. The animation needs `ffmpeg`: on the path, or named by `FFMPEG`.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`. All scripts run from the root.

## Structure

npm workspaces (ADR 111). The root holds the scripts, the shared tool configuration and the only version. A package is used by its name, never by a relative path (lint checks it). Its exports point at TypeScript sources in `src/`, and unit tests sit beside their code.

- `apps/editor/`: the app. Vite's root is its `src/` (`index.html`, `public/`). The build goes to `apps/editor/dist/`. `src/public/gewrit.config.json` lists the extension packages loaded at boot.
- `apps/editor/tests/e2e/`: Playwright tests. `serve-fixtures.ts` serves `examples/` and `tests/e2e/fixtures/` from another origin, so the tests load packages from a URL.
- `apps/storage-php/`: the PHP storage server (ADR 123, 124). It is not an npm workspace. It follows the HTTP API of `packages/storage-http/README.md` (ADR 125): change the two together.
- `apps/media-php/`: the PHP media server (ADR 126), for the `media` package. It follows the HTTP API of `packages/media/README.md`: change the two together. Its login check and error answers are copies of those of `storage-php`.
- `packages/core/`: the core, with the command palette. Public API is the barrel `src/index.ts`: it exports only what an extension author uses (ADR 97). `@gewrit/core/config` is for the app only. The core imports no `@gewrit/*` package.
- `packages/<name>/`: built-in extension packages (`text`, `markdown`, `theme`, `storage-local`, `storage-http`, `documents`, `forms`, `media`, `text-insert`, `text-transform`, `shortcuts`, `colophon`, `accessibility`). They import from `@gewrit/core` and `@gewrit/documents` only. `packages/documents/src/api.ts` is the second shared module, `@gewrit/documents`: document manager, storage contract and drafts live in that package, not in the core (ADR 107). Each `extension.ts` exports `name` and `extensions` (manifests only) as `./extension`. A new one also needs a dependency in `apps/editor/package.json` (that makes it a build entry, `packages/<name>.js`) and a line in `gewrit.config.json`. `media` and `text-transform` have no line there: the default app has no media server, and leaves out the text transforms.
- `packages/test-utils/`: the helpers of the package tests, and the documents that unit tests (`fakeStorage()`) and e2e tests (`seedDocuments()`) start with. A back end is a `storageProvider` package (ADR 78), or a server with the HTTP API of `storage-http` (ADR 125).
- `examples/`: example extension packages in plain JavaScript, written the way an external author would. `npm run dev:examples` loads them. `docs/extending.md` is the author guide.
- `docs/adr/`: one short decision record per decision. Add a new ADR for a new decision; do not rewrite old ones (supersede them).

## Conventions

- Gewrit is not stable until 1.0, so the API may break. Remove old names: no aliases, deprecations or compatibility code.
- Use the words as `docs/extending.md` defines them.
- Finished work leaves `docs/roadmap.md` and goes to `CHANGELOG.md`. Refer to ADRs or versions, not to phases.
- Strict TypeScript. Relative imports include the `.ts` extension.
- No decorators. Elements use `static properties` and `customElements.define()`.
- Element names `gw-*`, classes `Gw*`, context tokens `GW_*_CONTEXT`, extension aliases `Gw.<Type>.<Name>`.
- Reactivity uses the core `State<T>`. Do not add RxJS. Elements follow a state with `GwObserveController`, and reach shared APIs through contexts (`createGwContext`), not singletons.
- Elements use Lit controllers directly. Do not add a base class or a mixin.
- Extension packages and the app share the two modules through an import map (`@gewrit/core` -> `core.js`, `@gewrit/documents` -> `documents.js`, built by `apps/editor/vite.config.ts`). Do not bundle a second copy of either into a package.
- Public API changes need an update to `docs/extending.md`. `npm run build` emits the declarations to `apps/editor/dist/types/`.
- Do not depend on `@umbraco-cms/backoffice` or copy its code. It is a source of ideas only.
- Code ported from Scratchpad keeps its ISC notice.
- Tabs for indentation (Prettier). Run `npm run format` before committing.
