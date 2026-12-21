# 89. Remove the menu package and the menuItem type

Status: accepted (21-12-2026). Supersedes ADR 76.

## Context

ADR 76 added a menu panel so that commands without a chord could be reached. The palette (ADR 83) lists every command and runs it, and ADR 88 took the menu's toolbar button away. The menu was a second list of the same commands.

## Decision

The `menu` package, the `menuItem` manifest type (`GwMenuItemManifest`) and the `menuItem` entries of `utilities` are removed. The `menu` line leaves `gewrit.config.json`. The palette is the one list of commands. `describeStep` and `shortcutOf` stay: the palette shows shortcuts. The `panel` type and the panel host stay in core.

## Consequences

A package that added a `menuItem` has no menu to show it in: its command is in the palette already. There is no menu icon. The end-to-end tests for the utilities run the commands through the palette.
