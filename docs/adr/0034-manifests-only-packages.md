# 34. Packages hold manifests only

Status: superseded (12-12-2026). ADR 60 adds the entryPoint type.

## Context

A package could also run code when it loads (`onInit`), or provide an `entryPoint` extension.

## Decision

A package exports `{ name, extensions }` and nothing else. No code runs until an extension is used: element and API loaders are lazy.

## Consequences

Boot stays cheap, and the contract is small. A package cannot register extensions dynamically. If that is needed, add an `entryPoint` manifest type later.
