# 128. Panels return

Status: accepted (29-12-2026). Amends ADR 93.

## Context

ADR 93 removed panels, which nothing used, and said that one can come back when a package needs it. The media library is used beside the text: a modal would close after each image.

## Decision

- The `panel` type returns, with one function, `togglePanel(host, alias)`. There is no handle, result, `openPanel()` or `closePanel()`.
- The app shows the panel beside the workspace, with its title and a close button. On a window of at most 40rem it covers the workspace.
- A panel that opens takes the focus. Escape closes it, and the focus goes back to the text input.

## Consequences

The panel stays through a change of workspace, and not through a reload.
