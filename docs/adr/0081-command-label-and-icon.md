# 81. A label and an icon on the command

Status: accepted (21-12-2026)

## Context

The label and the icon of an action lived on the toolbar item (ADR 39) and on the menu item (ADR 76), so a command that has both said it twice, and a command with neither (such as Sort lines before it had a menu entry) had no text for a list of commands. The command palette lists every command, so the text must belong to the command.

## Decision

`command` manifests get an optional `meta: { label?, icon? }`. The label can be a term key (`#key`, ADR 59). The palette falls back to `name`. Every built-in command has a label, and those that had an icon keep it.

A `toolbarItem` and a `menuItem` use their own `label` and `icon` first, then those of the command. A menu item then falls back to its own `name`, as before. The built-in toolbar and menu items drop the values they had.

This amends ADR 37, 39 and 76. There is no `paletteItem` type: a second manifest for the same command would repeat the text again.

## Consequences

One text per command, in every place that lists commands. A toolbar item or a menu item can still say something else. A command cannot opt out of the palette: every command is listed, also Tab and Enter of `markdown`. A flag (such as `meta.hidden`) can come when a command needs it.
