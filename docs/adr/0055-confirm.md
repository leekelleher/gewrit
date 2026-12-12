# 55. confirm() is a core modal

Status: accepted (12-12-2026)

## Context

New and Open must ask before they discard unsaved changes. The prototype used `window.confirm`, which blocks the page and cannot be styled or tested.

## Decision

The core registers a `gw-confirm-modal` and exports `confirm(host, { message, headline?, confirmLabel?, color? }) → Promise<boolean>`. It resolves to `true` only when the user confirms. Cancel, Escape and a missing app answer `false` or reject like `openModal()`. The focus starts on Cancel. Terms: `gw_confirm`, `gw_cancel`.

## Consequences

Any package can ask a yes/no question in the style of the app.
