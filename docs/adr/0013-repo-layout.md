# 13. One package with folders

Status: superseded by ADR 111 (28-12-2026)

## Context

The API will change a lot in the first phases. Separate npm packages would add version and build overhead.

## Decision

One Vite package. Core code is in `src/core/` and built-in packages are in `src/packages/<name>/`. Packages may import only from `@gewrit/core` (a path alias); an ESLint `no-restricted-imports` rule enforces this.

## Consequences

The boundary is checked by lint. The repository can later be split into npm workspaces without changing imports.
