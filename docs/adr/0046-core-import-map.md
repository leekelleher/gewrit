# 46. The core is shared with external packages by an import map

Status: accepted (12-12-2026)

## Context

A package loaded from a URL is not bundled with the app, so a bare `import { peek } from '@gewrit/core'` has nothing to resolve to. A second copy of the core would break contexts and the registry.

## Decision

The page has an import map that maps `@gewrit/core` to the core. The build emits the core as a second entry with a stable name, `core.js`. In dev it maps to the source entry. A small Vite plugin writes the map into `index.html`. The app and the packages share one instance. `npm run build` also emits the declarations to `dist/types/`, so that authors can map `@gewrit/core` to them in their own `tsconfig.json` (see `examples/tsconfig.json`).

## Consequences

Built-in and external packages use the same import. The import map is a web platform feature, so a package needs no tooling. A host page that does not use the build must add the import map itself.
