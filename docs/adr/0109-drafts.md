# 109. Drafts

Status: accepted (22-12-2026)

## Context

Unsaved text lived only in the page. A crash or a restart lost it, and every switch of document had to ask whether the changes could go.

## Decision

The documents package keeps unsaved text in `localStorage`: one draft per saved document, and one per new text. It is written shortly after a change, and at once before a switch and on `pagehide`. A draft goes when the text equals the saved text, and on save, discard and delete.

Drafts come back without a question. Opening a document puts its draft on top, with the version that the draft started from, so that Save still finds a conflict. A fresh tab opens the new text that changed last, and a reload brings back the tab's own, by a key in `sessionStorage`. The documents with a draft, and the new texts, form a group "Unsaved" at the top of the document list.

The discard question goes. "Discard changes" is a command, and it asks, because that text is gone for good. The browser's leave warning stays only for a draft that could not be written.

A text is never replaced while its draft cannot be written: the switch is refused, with a message. An answer to a question (discard, delete, filename, conflict) counts only while the text it asked about is still open. The drafts are a palette source of their own, so they are listed while the storage fails.

## Consequences

Switching never asks. Drafts are plain text in the browser, also when a server holds the documents: whoever shares the browser profile can read them. New texts stay until they are saved or discarded.
