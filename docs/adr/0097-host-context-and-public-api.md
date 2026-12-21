# 97. `GwHostContext`, and a public API for authors only

Status: accepted (21-12-2026). Amends ADR 2 and ADR 67.

## Context

`GwCommandContext` is not only for commands. Conditions, palette sources, storage providers and entry points receive it too. Four places built it by hand. The barrel `src/core/index.ts` also exported managers, hosts and boot functions that no extension uses.

## Decision

- `GwCommandContext` is now `GwHostContext`: the host element, and `consume` to read a context from it. There is no alias, because there is no release yet.
- One factory, `hostContext(host)`, builds it. The app keeps its own `consume`, because a context provider ignores requests from its own host.
- The barrel exports what an extension author uses: manifest types, contexts and their API interfaces, helpers, and base types. Manager classes, hosts, the slot element, keybinding and condition internals, `loadConfig` and `loadPackages` leave it. `src/index.ts` imports `loadConfig` from its file.
- `GwAppElement` stays, marked internal. The page boots it, and the tests of the packages mount it.

## Consequences

An export in the barrel is a promise to authors. Add one only when an extension needs it, and document it in `docs/extending.md`.
