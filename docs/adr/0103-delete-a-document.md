# 103. Delete a document

Status: accepted (21-12-2026)

## Context

The storage contract ([ADR 51](0051-storage-provider-type.md)) could list, read, create and save, but not delete. The documents package had no way to remove a document.

## Decision

- `GwStorageProviderApi.delete(collection, id, version)` is a required method. It checks the version like `save()`: `conflict` when it is stale, `GW_ANY_VERSION` skips the check, `not-found` when the document is gone. A provider that cannot delete rejects with `failed`. A required method keeps the contract simple, and a provider has one place to say no.
- `GwDocumentManager.delete({ force? })` deletes the open document, which must be a saved one (`invalid` otherwise). After it, the editor keeps its text as a document that is not saved.
- The documents package has the command `Gw.Command.Document.Delete` ("Delete document"), and the condition `Gw.Condition.Document.Saved`, which is true while the open document has an id. The command carries the condition, so the palette lists it only then ([ADR 96](0096-conditions-on-more-types.md)). It has no keybinding and no toolbar item.
- The command asks with a danger `confirm()`, deletes, puts a new document in the editor (the same as "New document"), and shows "Deleted." in the status. An error, a conflict too, is reported and nothing changes: the user opens the document again to see the newer version. There is no dialog that offers to force.
- `storage-local` deletes the entry from the browser storage.

## Consequences

Every provider must add `delete()`. There is one provider in the repository, so none else changes. The history of the browser keeps an entry with the deleted document in the hash: Back to it reports that it is not found. The recent list drops the document by itself, because it only shows documents that the provider lists.
