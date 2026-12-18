# 74. Lists end on an empty item, and indent works on every selected line

Status: accepted (18-12-2026)

## Context

Enter on an empty list item added another one, so a list could not end. Indent and unindent changed one line. Tab on a selection of several lines put two spaces in front of the selection.

## Decision

The `markdown` transforms change:

- Enter on a list item with no text takes the marker and the indent off the line, and keeps the caret there. It starts no new line. A selection, or text after the caret, keeps the old behaviour.
- Indent and unindent act on every line the selection touches. A selection that ends at the start of a line leaves that line out. Indent leaves blank lines blank when there are several lines. The selection grows or shrinks with the text.
- Tab with a selection across lines indents them, like `Mod+]`. Without one, it inserts one indent step, as before. `Shift+Tab` unindents.

The first line of the text is now a line start for a caret at 0 (it was the second line when the first one was empty).

## Consequences

One edit replaces the whole block of lines, as one undo step. Tabs are not unindented, only spaces.
