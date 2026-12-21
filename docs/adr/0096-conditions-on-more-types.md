# 96. Conditions on commands, palette sources and entry points

Status: accepted (21-12-2026). Amends ADR 67.

## Context

`conditions` sat on every manifest, but only slot items and keybindings read it. A condition on a command, a modal or a palette source was ignored without a word. The types did not say so.

## Decision

`conditions` leaves `GwManifest`. The types that honour it have it (`GwConditional`):

- Slot items: `editor`, `headerItem`, `footerItem` (`GwSlotItemManifest`) and `toolbarItem`. A slot leaves the item out. As before.
- `keybinding`. It does not match. As before.
- `command`. A command is available while its conditions are true. This is not the same as enabled. `isEnabled()` dims a command in a list. A command that is not available is left out: the palette does not list it, a toolbar button for it is not shown, and `execute()` refuses it. `GwCommandsManager.isAvailable()` follows it, and `GwCommandController.available` reads it.
- `paletteSource`. A source whose conditions are false gives no rows.
- `entryPoint`. It runs while its conditions are true. It is cleaned up when they turn false, and runs again when they are true again. `start()` does not wait for it.

The other types (a modal, an icon set, a setting, a localization, a condition, a storage provider) cannot have conditions. TypeScript says so.

`evaluateConditions()` asks the conditions once, after their modules have loaded. A command that runs, and a palette source that gives its rows, use it. A list that follows the conditions uses `observeConditions()`.

## Consequences

The palette reads the conditions of the commands when it opens, and does not follow them while it is open. A command that checks `Gw.Condition.EditorFocused` would never show in the palette, because the focus is in the palette: use `isEnabled()` for that.
