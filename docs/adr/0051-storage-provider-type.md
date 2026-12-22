# 51. The storageProvider type

Status: accepted (12-12-2026). ADR 63 changes the module export to a factory. ADR 107 moves it to the documents package.

## Context

ADR 10 chose `storageProvider` extensions with `list`, `read`, `save` and `create`. It left the shape open.

## Decision

`GwStorageProviderManifest` has a lazy `api` that resolves to `GwStorageProviderApi`: `collections()`, `list(collection)`, `read(collection, id)`, `create(collection, id, text)` and `save(collection, id, text, version)`. A version is an opaque string. `GW_ANY_VERSION` (`*`) skips the check. Failures reject with `GwStorageError`, whose `kind` is `conflict`, `exists`, `not-found`, `invalid` or `failed`. The app uses one provider: the one with the highest weight.

## Consequences

A site picks its back end by listing one package, or by weight. Listing storage-http and storage-local together gives the server priority. Documents of several providers do not mix.
