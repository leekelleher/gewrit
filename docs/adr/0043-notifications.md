# 43. Notifications: peek and stay

Status: accepted (12-12-2026)

## Context

ADR 16 describes toasts. Authors need an API that does not ask them to build an element.

## Decision

`peek(host, { message, headline?, color? })` shows a notification that closes after 4 seconds. `stay()` shows one that stays until it is closed. Both return the overlay handle. `color` is `default`, `positive`, `warning` or `danger`. The core renders `gw-notification` (text, a colour bar and a close button) and the user can close it. The close button is labelled with a localized term.

## Consequences

Notifications are data, so they look the same everywhere. Custom content (for example an Undo button) is not possible yet.
