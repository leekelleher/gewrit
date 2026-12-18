# 70. Shortcut chords

Status: accepted (18-12-2026). Amends ADR 38. Amended by ADR 73.

## Context

ADR 38 had no chords. Chords such as `Mod+K Mod+S` free the single keys for the editor.

## Decision

`key` may have two steps, with a space between them: `Mod+K Mod+S`. The space bar is `Space`. A spec with more steps is ignored, with one warning.

The first step of a chord stops the browser's own shortcut and waits. A chord that starts with a key wins over a single binding on that key. The next key press either finishes a chord and runs its command, or ends the wait. Any key that does not finish it, Escape too, is also kept from the browser. A modifier on its own does not end the wait. There is no time limit.

While a chord waits, the footer of the app (`role="status"`) says which one, with the term `gw_chord_pending`. There is no footer slot or manifest type yet.

## Consequences

The state machine has one pending step. A chord of three steps needs a new decision. The footer is core UI for now. Phase 8 decides how extensions fill it.
