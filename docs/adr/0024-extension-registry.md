# 24. Extension registry

Status: accepted (12-12-2026)

## Context

Everything except the shell is an extension, so the shell needs one place that knows the registered extensions.

## Decision

`GwExtensionRegistry` has `register`, `registerMany`, `unregister(alias)`, `get(alias)` and `byType(type)`. `byType` returns an `Observable` of the manifests of one type. `register` throws when `type` or `alias` is missing, or when the alias is already registered. One `State` holds all manifests.

## Consequences

Conditions, kinds and overrides are not in Phase 3. They come in Phase 4 on top of this registry.
