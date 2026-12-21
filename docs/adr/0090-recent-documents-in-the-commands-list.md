# 90. Recent documents in the commands list

Status: accepted (21-12-2026)

## Context

`Mod+Shift+P` and `F1` open the commands list. The recent documents (ADR 84) showed only in the documents list, behind `Mod+P`. VS Code shows the files that were opened last at the top of its first list too.

## Decision

The `document-browser` package adds a second `paletteSource`, `Gw.PaletteSource.Documents.Recent`, with the prefix `>` and weight 100. Sources of one mode share a list, highest weight first, so its rows come before the commands. It lists the recent documents, newest first, under "Recent documents", and leaves out the open one, a document that is gone, and a collection that is not listed any more. A click opens the document as in the documents list. Both sources build their rows with `documentRow`.

The commands always have a heading now, as a list with no heading under another one would look as if it belonged to it: "Recently used" and "Other commands", or "All commands" when no command was chosen yet.

## Consequences

The order of the commands list is: recent documents, recently used commands, other commands. A word that is typed filters all three, so a recent document shows in the commands list when its title or place matches. Asking for the titles of the recent documents lists their collections each time the palette opens. This amends ADR 86.
