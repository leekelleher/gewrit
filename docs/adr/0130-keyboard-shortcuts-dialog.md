# 130. A keyboard shortcuts dialog

Status: accepted (29-12-2026).

## Context

The palette shows the first keybinding of each command. Nothing lists them all.

## Decision

- A built-in package, `shortcuts`, shows a modal with each command that has a keybinding and all its keys. It opens with `Mod+K Mod+S`, or from the palette.
- The `conditions` of the bindings are not evaluated: the dialog has the focus, so the keys of the editor would be missing.
- The core exports `describeKey()`, which writes a key as the user knows it.

## Consequences

A site can leave the package out. In the default app `Mod+K` now starts a chord everywhere, not only in the editor, so the browser's own `Mod+K` is blocked while the page has the focus.
