# 133. Conditions are the only gate on a command

Status: accepted (30-12-2026). Supersedes `isEnabled()` of [ADR 37](0037-commands.md), [67](0067-conditions.md) and [96](0096-conditions-on-more-types.md), and the dimmed rows of [ADR 83](0083-palette-source-and-palette-package.md).

## Context

A command had two gates: `conditions` hid it, and `isEnabled()` dimmed it. Because `isEnabled()` was part of the API of a command, the palette and each toolbar button loaded the module of the command to ask. The core also had two implementations of "are these conditions true?".

## Decision

- `GwCommandApi.isEnabled`, `GwPaletteRow.enabled` and `GwCommandController.enabled` go. A command that cannot run is not listed, and has no toolbar button. So has one that is not registered.
- `Gw.Condition.TextInputAvailable` (core) is true while there is a text input, and `Gw.Condition.Document.Available` (`documents`) while something shows the document. Keybindings keep `Gw.Condition.TextInputFocused`.
- `observeConditions()` has a third value, `undefined`, for "not answered yet". `evaluateConditions()` is its first answer.

## Consequences

The palette loads no command modules to list them. A command that uses `textInputCommand()` needs the condition in its manifest, or it is listed while it can do nothing. A conditional toolbar button appears a moment after the page.
