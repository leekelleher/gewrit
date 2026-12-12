# 32. Manifest types by a merged type map

Status: accepted (12-12-2026)

## Context

Phase 3 has a manifest base only. `byType()` takes a string, and callers cast the result.

## Decision

Core declares `interface GwManifestTypes` that maps a type name to its manifest interface (`command`, `editor`, `icons`, `keybinding`, `localization`, `modal`, `panel`, `toolbarItem`). `registry.byType('command')` reads its result type from that map. For a type that is not in the map, the caller names the type: `byType<MyManifest>('my-type')`. A package adds its own type with `declare module '@gewrit/core' { interface GwManifestTypes { my: MyManifest } }`. `GwAnyManifest` is the union of all values. `register()` accepts `GwManifest | GwAnyManifest`, so a typed manifest literal keeps its extra fields.

## Consequences

Typos in a type name fail at compile time, and third-party types are first class. The registry does not validate the shape of a manifest at runtime: it only checks `type` and `alias`.
