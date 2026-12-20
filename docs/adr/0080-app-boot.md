# 80. The app boots with `app.boot(config)`

Status: accepted (20-12-2026). Amends ADR 33, 47 and 62.

## Context

`src/index.ts` ran the boot steps itself: configure the settings, load the packages, start the entry points, set `config`. The order matters (the entry points and the providers read the settings), and every test that needed a booted app repeated parts of it.

## Decision

- `GwAppElement.boot(config: GewritConfig): Promise<void>` does the steps in that order. It sets `config` last, which tells the page that boot is done.
- An app boots once. A second call rejects with `The app has booted already.`
- `src/index.ts` loads the config and calls `app.boot()`.
- Unit tests that only need some extensions keep using `mountApp()` and `entryPoints.start()`.

## Consequences

- The boot order lives in core, with a test.
- Conditional keybindings can still miss the first key press, while their lazy condition modules load. This is not changed here.
