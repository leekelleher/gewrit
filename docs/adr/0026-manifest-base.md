# 26. Manifest base

Status: accepted (12-12-2026)

## Context

Every extension needs the same identity fields. Elements need to say how they are created.

## Decision

`GwManifest` has `type`, `alias`, `name`, optional `weight` and optional `meta`. `GwElementManifest` adds `elementName` (the tag to create) and an optional `element` loader, `() => Promise<unknown>`, which imports the module that defines the tag.

## Consequences

The loader keeps extensions lazy, and it works for plain JavaScript packages. The module must define the tag as a side effect. Per-type manifest interfaces arrive in Phase 4.
