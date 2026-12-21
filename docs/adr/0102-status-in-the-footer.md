# 102. The status in the footer, and the document name next to it

Status: accepted (21-12-2026)

## Context

`peek()` showed a toast that closed by itself, for a message such as "Saved." A toast covers the editor for a message that needs no answer. The name of the open document was in the header, apart from the other things that say what state the document is in.

## Decision

- `peek()` shows its message in the status: a core footer item (`gw-status`, weight -100) at the right end of the footer. It shows a dot in the colour of the message and the text. A new `peek()` replaces the one that is shown. The headline is not shown. The status is a live region that is always there, so a screen reader announces each message. `GwNotificationManager.showStatus()` holds it, apart from the notifications.
- `stay()` keeps the toast, with a headline and a close button, for a message that must be read (an error).
- The name of the document (`gw-document-name`) becomes a footer item with weight 100, at the left. The `headerItem` type stays, with no built-in user for now.
- The footer is a flex row. It has no role: each item that reports something is a live region itself (ADR 101).

## Consequences

This amends [ADR 43](0043-notifications.md): `peek()` no longer makes a toast. The built-in packages and the examples need no change. The API of `peek()` and `stay()` is the same, and `showNotification()` lost its `duration` parameter.
