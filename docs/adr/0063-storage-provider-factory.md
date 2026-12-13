# 63. A storage provider module exports a factory

Status: accepted (12-12-2026). Amends ADR 51.

## Context

A provider module exported the API object. storage-http needs its URL from the settings, and an object has no context to read them from.

## Decision

The default export of a `storageProvider` module is a `GwStorageProviderFactory`: `(ctx) => GwStorageProviderApi`. `ctx` is the command context that the app supplies. The document manager runs the factory once per provider, and keeps the API. A factory that throws gives a `failed` `GwStorageError`, like a module that does not load.

## Consequences

The provider reads its settings once, when it is first used. A provider that needs no context ignores it (`storage-local`).
