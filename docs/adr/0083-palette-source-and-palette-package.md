# 83. The paletteSource type and the palette package

Status: accepted (21-12-2026). ADR 85: the commands keep the order of the manifests, and the recent ones come first. ADR 93 removes `meta.sorted`. ADR 94 moves the palette into the core, and the documents mode into the `documents` package.

## Context

ADR 8 and 77 name a command palette as the keyboard route to every command. VS Code's palette also finds files, and shows the recent ones. Gewrit has documents (ADR 50), and wants one place to reach both.

## Decision

A new manifest type, `paletteSource`, with `meta: { prefix?, sorted? }` and `api`, whose default export has `rows(ctx): Promise<GwPaletteRow[]>`. A row has a `label`, an optional `detail`, `icon` and `shortcut`, an optional `enabled` observable, and `run(ctx)`. A label from a manifest sets `translate`, and then a `#key` is a term. Document titles are not terms.

A new built-in package, `palette`, has a `modal` (`gw-command-palette`), two commands and a toolbar button. The text in the field decides the mode: a prefix that a source names (`>`) shows the sources with that prefix, and anything else shows the sources without one. Sources of one mode share a list, highest weight first. The palette asks for the rows once when a mode opens, and filters them itself: every word of the rest must be in the label or the detail, in any order, ignoring case. `sorted` puts the rows of a source in order of their label.

- `palette` itself has the source for `>`: every `command`, with its label, icon and shortcut. A command that is not enabled is dimmed and skipped.
- `document-browser` has the source without a prefix: every document of every collection, titles first, recent documents before the others.
- `Mod+Shift+P` and `F1` open the commands. `Mod+P` opens the documents, and stops the browser from printing. The key of the mode that is open closes the palette, and the key of the other mode switches. A toolbar button opens the commands.
- The field is a combobox, and the rows a listbox. The focus stays in the field. The arrow keys wrap, Enter chooses, Escape closes.
- The palette closes first. Then the command that opened it runs the row, with its own host, and focuses the editor. The focus goes to the editor also when the palette was dismissed.

## Consequences

Any package can add rows, also an external one. Commands mode lists every command, and follows the enabled state of all of them, so it loads their modules. Documents mode lists every collection each time it opens: storage has no search. Conditions on a `command` are not honoured. A fuzzy match, recent commands and settings in the palette are left for later.
