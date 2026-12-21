# 94. The command palette is part of the core

Status: accepted (21-12-2026). Amends ADR 2, 83 and 88.

## Context

ADR 88 made the palette the entry point of the app. It was still a package (ADR 83). A site without `packages/palette.js` had no way to reach a command, and the `documents` package ran a palette command by alias that might not exist. The palette also owned "Open document", `Mod+P` and the heading rules of the documents, which belong to the `documents` package.

## Decision

The palette moves from `src/packages/palette/` to `src/core/palette/`. The core registers its manifests (a modal, the command `Gw.Command.Palette.Commands`, the keys `Mod+Shift+P` and `F1`, a toolbar button, the commands source and the icon) in the same way as its confirm modal. A site can still unregister or replace them. `packages/palette.js` is gone. The element loads when the palette opens.

ADR 2 stays true in this form: the core is the shell, the extension system and the entry point of the app. Everything else is an extension.

The core knows only the mode for commands (`>`). It exports `openPalette(ctx, prefix)`. That function opens the palette in the mode with that prefix, closes it when that mode is open already, and switches when another mode is open. The `documents` package owns the documents mode: the command `Gw.Command.Document.Open` ("Open document", icon `search`, `Mod+P`) calls `openPalette(ctx, '')`. The header name runs that command.

The terms of the palette are core terms (`gw_palette_*`). The palette command has the lowest weight, so it is the last in the list of commands.

A heading shows only when the rows of the mode are in two or more groups. A source always sets a group, and the element decides. With no recent command and no recent document there is no heading.

The palette and `GwCommandController` share `describeCommand(manifest, bindings)`: the label (`meta.label`, or else the name), the icon and the shortcut. A controller gives the name of a command that has no label.

`lucide(body)` is a core export for the SVG of a Lucide icon, with one licence notice.

## Consequences

An external package that listed `packages/palette.js` must drop it. The core grows by about 600 lines. The tests of the palette use test commands and test sources, and the test of the documents mode is in the `documents` package.
