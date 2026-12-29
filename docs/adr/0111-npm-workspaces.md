# 111. npm workspaces

Status: accepted (28-12-2026). Supersedes ADR 13 and ADR 100, and amends ADR 47.

## Context

PHP servers will sit beside the editor (roadmap Phases 15 and 16, later 15 and 17). The repository was one Vite package (ADR 13).

## Decision

- npm workspaces. `apps/editor` is the editor. `packages/` holds `core`, one package for each built-in extension, and `test-utils`. Each has its sources in `src/`.
- A package is used by its name, never by a relative path, and lint checks it. The core imports no `@gewrit/*` package. An extension package imports `@gewrit/core` and `@gewrit/documents` only. Its tests may also import `@gewrit/test-utils` and `@gewrit/textarea/extension`.
- The exports of a package point at its TypeScript sources. There is no build for each package and no path alias: one Vite build in `apps/editor` makes the site. `@gewrit/core/config` exists for the app only.
- An extension package has an `extension.ts` with `name` and `extensions`, exported as `./extension`. Every dependency of the editor with that export is a built-in: it is built as `packages/<name>.js`, as before.
- The root has the only version and the shared tool configuration. Each workspace is private, at version 0.0.0.
- The end-to-end tests are in `apps/editor/tests/`. The example packages are in `examples/`, and are not workspaces.
- The root names `apps/editor`, not `apps/*`, as a workspace. A PHP app is not an npm package and stands alone.

## Consequences

The built site has the same public files. The type declarations are in `apps/editor/dist/types/`. A package cannot be published alone until it has its own build. A new built-in extension is a folder in `packages/`, a dependency of the editor and a line in `gewrit.config.json`.
