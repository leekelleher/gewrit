# 84. Recent documents

Status: accepted (21-12-2026). The key is `gewrit:recent-documents` since 21-12-2026, as `gewrit:recent-commands` (ADR 85). The old key is not read.

## Context

The palette shows the documents that were opened last first (ADR 83). Something must remember them.

## Decision

The `document-browser` package has an entry point that follows the state of the document manager. A document that is opened or saved for the first time goes to the top of a list of ten, in `localStorage` under `gewrit:recent`, as `{ collection, id }`. A new document is not in it yet. What cannot be read (not JSON, not a list, bad entries) is dropped. A storage that is full or blocked is ignored.

The documents source leaves out documents that are gone and the one that is open. The list is per browser, not per site.

## Consequences

No change to core or to the `storageProvider` contract. A second provider shows the same recents, and ids that it does not list drop out. Moving the list into core, so that other packages can read it, can follow when one needs it.
