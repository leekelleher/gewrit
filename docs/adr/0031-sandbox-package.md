# 31. Dev sandbox package

Status: superseded (12-12-2026). Phase 4 removed the sandbox package. The end-to-end tests load a fixture package from another origin instead (see ADR 33 and `src/e2e/fixtures/`).

## Context

Before Phase 4 loads packages from the config, the running app still needs a way to show the slots and hosts working.

## Decision

`src/packages/sandbox/` holds throwaway extensions: four toolbar buttons (dialog, drawer, panel, toast) and a placeholder editor. `src/index.ts` registers them when `import.meta.env.DEV` or `VITE_SANDBOX=true`. The build drops them otherwise. The end-to-end tests build with `VITE_SANDBOX=true`.

## Consequences

Phase 4 removes the package or turns it into a real config entry. A production build contains no sandbox code.
