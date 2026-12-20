# 79. storage-local reads its collections from a setting

Status: accepted (20-12-2026). Amends ADR 57.

## Context

`storage-local` had two fixed collections, `blog` and `notes`, copied from the mock server. With the mock server gone (ADR 78), the site owner should name the collections.

## Decision

- A site setting `storage-local.collections` (string, `scope: 'site'`, default `notes`) lists the collection ids, separated by commas.
- The provider reads it once, when it is created. It trims each id, drops empty and repeated ids, and keeps the order. An id that `isDocumentId()` refuses is dropped with a `console.warn`, because it could not be in the URL hash (ADR 71). When no id is left, the collection is `notes`. The label of a collection is its id.
- `gewrit.config.json` sets `"storage-local.collections": "blog, notes"`.
- The key format `gewrit:local:<collection>/<id>` does not change, so stored documents stay.
- A collection that the setting does not name fails with `not-found`.

## Consequences

- A site can have any collections without code.
- A typo in the setting drops a collection from the list, but not its stored documents.
