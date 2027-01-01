# 146. One command for headings

Status: accepted (01-01-2027).

## Context

ATAG 2.0 B.2.2.1 asks that it is no harder to write accessible content than other content. Bold had a command and a heading had none, which favours bold text as a fake heading.

## Decision

- `markdown` has one command, "Heading", on `Mod+K H`. It goes from plain text to level 2, 3, 4 and back to plain.
- Level 1 is left to the title of the page: the command takes it to level 2. Levels 5 and 6 go to plain.
- With more than one line, the first line that is not blank decides, and blank lines get no marker.

## Consequences

One key covers headings, and a level below 4 is typed by hand. Underlined headings are not recognised.
