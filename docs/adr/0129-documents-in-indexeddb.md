# 129. Documents in IndexedDB

Status: accepted (29-12-2026). Amends ADR 57.

## Context

`storage-local` kept its documents in `localStorage`, which holds about 5 MB for each site. Documents shared that space with drafts and settings, so many documents could stop a draft from being written. The version check of a save was not atomic: two tabs could both pass it.

## Decision

- Documents are in IndexedDB: the database `gewrit`, with one object store `documents`. The key is `[collection, id]`, and the value is `{ text, version }`.
- A save, create or delete checks and writes in one transaction. Each call has its own connection. There is no library.
- Drafts, settings and recent lists stay in `localStorage`. A draft is written while the page closes.
- There is no migration. Old `gewrit:local:*` entries stay in `localStorage`, and are not read. Gewrit is not public yet.

## Consequences

The storage contract does not change. Documents from before this change no longer show. The browser can still clear the data of a site when disk space is low. `navigator.storage.persist()`, offline use, and a backup of all documents are for later.
