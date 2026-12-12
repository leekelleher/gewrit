# 12. Vitest browser mode and Playwright

Status: accepted (12-12-2026)

## Context

Custom elements, shadow DOM and selection APIs are the core of the app, and jsdom handles them poorly.

## Decision

Unit and component tests under `src/` run with Vitest in browser mode (Playwright provider, Chromium). The mock API handlers are plain Request-to-Response functions, so their tests run in Node. Playwright Test runs end-to-end tests against the built app.

## Consequences

One toolchain shared with Vite. Browser tests need Chromium installed.
