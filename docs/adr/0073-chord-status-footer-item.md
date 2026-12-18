# 73. The pending chord is a footer item

Status: accepted (18-12-2026). Amends ADR 70.

## Context

ADR 70 had core draw the pending chord in the footer, with no slot. ADR 72 adds the slot.

## Decision

Core registers the footer item `Gw.FooterItem.PendingChord` (`gw-pending-chord`). It reads the pending step from a new context, `GW_KEYBINDINGS_CONTEXT`, which the app provides: `{ pending: Observable<string | undefined> }`. The term is still `gw_chord_pending`. The keybindings controller implements the context type.

## Consequences

The footer markup of the app is only the slot. Another extension can read the pending step, or show its own status next to it. A package can lower the weight of its own item to sit after the chord text.
