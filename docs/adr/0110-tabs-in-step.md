# 110. Tabs stay in step

Status: accepted (22-12-2026)

## Context

Two tabs can hold the same document. Each wrote the same draft, and a save in one made the next save in the other a conflict.

## Decision

The document manager talks to the other tabs through a `BroadcastChannel` named `gewrit:documents`. The messages are `changed`, `saved`, `discarded` and `deleted`. Each names the draft key of its text, so a tab ignores a text that it does not have open, and a new text works the same way as a document.

A tab that receives a change keeps its selection, within the new length, and writes and sends nothing for it. After `saved` it takes over the version. After `deleted` it keeps its text as a new one, and says so in the footer.

A change names the version that it was typed on, and a tab on another version ignores it, so that a save there still finds the conflict. After `saved`, text that was typed in the receiving tab stays, on the new version.

## Consequences

When both tabs change the text before a message arrives, the last change wins. In the receiving tab the textarea engine loses its undo history and scrolls to the top, because it gets the text through `setText()`.
