# 140. Lists and quotes

Status: accepted (01-01-2027)

## Context

To put a list or quote marker on several lines by hand is slow. GitHub's editor has commands for it, on `Ctrl+Shift+7`, `8` and period.

## Decision

- `markdown` gets `UnorderedList`, `OrderedList` and `Quote`, on `Mod+K 8`, `Mod+K 7` and `Mod+K .`. A keybinding matches the character of a key, which Shift changes by keyboard layout, so GitHub's keys would need a change to the core.
- They work on the selected lines, and the same command takes the markers off.
- A list command on the other kind of list changes the kind. A list is numbered in the order of its lines, after their indent. Blank lines get no marker.
- A quote goes at the start of every line, blank ones too, so it stays one block.

## Consequences

Enter does not continue a quote. A list command on a quoted list puts its marker before the `>`.
