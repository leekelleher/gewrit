# 38. Keybindings

Status: accepted (12-12-2026). ADR 69 and 70 change where it listens, and add chords.

## Context

Shortcuts must be extensions, so that a package can add a second shortcut for a command without replacing it.

## Decision

A `keybinding` manifest has `meta: { key, command }`, for example `Mod+Shift+H`. `Mod` is Cmd on macOS and Ctrl elsewhere. Other modifiers are `Ctrl`, `Alt`, `Shift` and `Meta`, and the event must hold exactly the modifiers in the spec. The key matches `event.key`, ignoring case. There are no chords. `GwKeybindingsController` listens for `keydown` on `<gw-app>`. It skips an event that is already handled (`defaultPrevented`). The matching binding with the highest weight wins; it calls `preventDefault()` and runs its command with the focused element as host. A disabled command is skipped by `execute()`, but the browser default is still prevented.

## Consequences

Shortcuts work while the focus is inside the app. The editor engine must take the focus (Phase 5). The browser default is prevented before the command is known to be enabled, because the answer is asynchronous.
