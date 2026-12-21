# 86. Groups in the palette

Status: accepted (21-12-2026). ADR 90: the commands always have a heading.

## Context

ADR 85 put the commands that were chosen last at the top of one list. VS Code shows them as a separate list, "recently used", above "other commands". With one list, the user cannot tell where the recent ones end.

## Decision

A palette row has an optional `group`: a heading for the rows that follow. Rows next to each other with the same group share one heading, and rows without a group have none. With `translate`, the heading can be a term key, as the label can. The palette shows a group as an ARIA `group` inside the listbox, named by its heading.

The commands source sets the group when there are recent commands: "Recently used" for those, and "Other commands" for the rest. A recent command is listed once, in its own group. A recent alias that is not registered any more is ignored. Without recent commands the list has no headings. A filter keeps the headings of the groups that still have rows.

## Consequences

Any source can group its rows. The documents source does not group its recent documents yet. The group names are not translated apart from the English terms of the `palette` package.
