# 69. Shortcuts work when nothing has the focus

Status: accepted (18-12-2026). Amends ADR 38.

## Context

The key listener was on `<gw-app>`. After a click on empty page space the focus is on `<body>`, so a shortcut such as Ctrl+S did nothing.

## Decision

The listener is on `document`. It handles a key press that comes from inside the app, and one with nothing focused (the target is `<body>` or `<html>`). A key press from any other element is left alone, so an app that sits in a bigger page does not take its shortcuts. With nothing focused, the command runs with a host that the app gives (the `main` element). The app itself cannot be the host, because a context provider ignores requests from its own element.

## Consequences

Shortcuts keep working after a click on the page. A shortcut needs a condition to stay away from other places, as before.
