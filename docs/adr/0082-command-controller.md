# 82. GwCommandController

Status: accepted (21-12-2026). ADR 93 removes the `focusEditor` option of `run()`.

## Context

The toolbar button and the menu entry each followed the commands, the enabled state of their command, and the keybindings, and each ran the command. The command palette would have been the third copy.

## Decision

Core exports `GwCommandController`, a Lit controller (no base class, ADR 21). A host sets `command` (an alias) and reads `enabled`, `label`, `icon` and `shortcut`. `run({ focusEditor })` runs the command with the host as the command's host, and can return the focus to the editor afterwards. The controller reaches the commands and the registry through the contexts of the host.

`shortcutOf(bindings, command)` is exported too. It gives the first keybinding of a command as the user knows it (`Ctrl+K U`), with `describeStep` for each step. The palette uses it for rows that no element owns.

`gw-toolbar-button` and `gw-menu-entry` use the controller. They behave as before, apart from the fallback of ADR 81.

## Consequences

The enabled state, the shortcut text and the run logic live in one place. The toolbar button still does not return the focus to the editor: a command that opens a panel would lose its focus. The shortcut ignores the `conditions` of the keybinding, as in ADR 76.
