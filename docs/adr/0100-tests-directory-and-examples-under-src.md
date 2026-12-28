# 100. A `tests` directory, and the examples under `src`

Status: superseded by ADR 111 (28-12-2026)

## Context

The end-to-end tests, their fixtures and the test results sat in different places: `src/e2e`, `src/test-fixtures` and `test-results/` at the root. The examples were at the root, outside the dev server, so they could not be tried in the browser.

## Decision

- `tests/e2e/` holds the Playwright specs, helpers and the fixture server. `tests/fixtures/` holds the documents that unit and e2e tests share. Playwright writes its output to `tests/results/` (`outputDir`, ignored by git). Unit tests stay beside their code.
- The examples move to `src/examples/`, so the dev server serves them. `npm run dev:examples` (Vite mode `examples`) adds them to the `gewrit.config.json` that it serves. `npm run dev` and the build do not load them.

## Consequences

The root holds configuration, docs and `tests/`. `src/packages/test-utils.ts` imports the documents from `tests/fixtures/`. The build does not include `src/examples/`: nothing references it.
