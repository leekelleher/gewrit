# 134. Groups of commands and slot items

Status: accepted (30-12-2026). Amends [ADR 72](0072-header-and-footer-slots.md), [85](0085-palette-command-order-and-recents.md) and [86](0086-palette-groups.md).

## Context

The palette listed more than 15 commands under one heading. `weight` could keep the commands of a package together, but nothing named them.

## Decision

- A new manifest type, `group`, with `meta.label` (default: `name`) and `weight`. A `command`, `toolbarItem`, `headerItem` or `footerItem` names it by alias in `group`. An alias that no group has is the same as none, so a group can register after its items. A group has no `conditions`.
- A group takes its place by its own weight, among the items without one. In a group, the items sort by their weight.
- A slot puts the items of a group in a box with the role `group`, named by the label, with a line between it and its neighbours. It hides while all its items are hidden. A slot with `single` ignores groups.
- The palette lists the recently used commands, then the groups under their labels, then the other commands under "Other commands". "All commands" is gone.
- The `shortcuts` dialog lists the groups the same way. The core exports `groupManifests()`, so that both order them alike.
- `documents`, `markdown` and `utilities` register a group each. `forms` uses the one of `documents`.

## Consequences

Two packages share a group by naming the same alias. A recently used command is listed once, above its group. Groups of equal weight follow the order of their first command, which is the order of the packages.
