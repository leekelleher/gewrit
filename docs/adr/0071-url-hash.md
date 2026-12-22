# 71. The document is in the URL hash

Status: accepted (18-12-2026). ADR 109 drops the question before a switch: drafts keep the text.

## Context

A reload or a link lost the open document. The browser history did nothing. Core has no routing, and the document manager has no UI: it never asks the user anything.

## Decision

The `document-browser` package has an `entryPoint` that keeps the hash and the open document the same. The hash is `#<collection>/<id>`, each part with `encodeURIComponent`. A new document that was not saved has no hash.

- A document that is opened, started or first saved adds a history entry (`pushState`). A save of an open document does not. Back and Forward switch documents.
- A link or a reload opens the document in the hash, once the editor engine is there. A hash that fails to open is reported, and removed from the URL.
- A change of the hash (Back, a link, the address bar) opens that document. No hash starts a new document. The user is asked about unsaved changes first, with the same question as the commands. When the user keeps them, or the hash makes no sense, the hash is put back (`replaceState`).

The message and the question are shown through the editor's element, because the app element cannot reach its own contexts (ADR 69).

## Consequences

Without the package there is no hash. Core stays free of routing. Back to the entry of a new document starts a new document, and the saved document is left behind. The "put back" step overwrites the entry that Back landed on. A second Back while the question is open asks again.
