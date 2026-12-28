# 47. Built-in packages load by URL, like any other package

Status: accepted (12-12-2026). Amended by ADR 111.

## Context

Built-in features are packages (ADR 2). ADR 7 says they use the same path as external ones. The app bundles them, but `loadPackages()` imports URLs.

## Decision

Each folder `src/packages/<name>/` with an `index.ts` is a build entry. The build emits it as `packages/<name>.js`, next to `core.js`. `gewrit.config.json` lists these URLs like any other package. A small Vite plugin serves `/packages/<name>.js` from the source in dev. The packages import `@gewrit/core` and share the core chunk with the app: there is one instance.

## Consequences

A site drops a built-in by deleting a line in the config. A package is a module that exports `name` and `extensions`, so the shape is the same for built-in and external packages. A new folder is picked up by the build and the dev server with no other change.
