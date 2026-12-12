# 58. The coverage gate covers the built-in packages

Status: accepted (12-12-2026)

## Context

ADR 30 gates `src/core` at 100%. The built-in packages are shipped code too.

## Decision

`npm run test:coverage` measures `src/core/**` and `src/packages/**`, and fails below 100% for lines, branches, functions and statements. Tests, `test-utils.ts` files, the core barrel and the `index.ts` of each package (manifests only) are excluded. CI runs it. End-to-end tests load the built packages.

## Consequences

One rule for all shipped code. Package tests mount a real `<gw-app>` and use the mock API through `getResponse`, so they test the packages as the app runs them.
