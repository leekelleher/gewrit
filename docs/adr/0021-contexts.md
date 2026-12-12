# 21. Contexts

Status: accepted (12-12-2026)

## Context

Extensions need to reach shared APIs (registry, managers) without importing singletons. `@lit/context` implements the community `context-request` event protocol as Lit controllers, with no decorators.

## Decision

Contexts wrap `@lit/context` (a runtime dependency). The core exports `createGwContext<T>(alias)` and re-exports `ContextProvider` and `ContextConsumer`. The alias is the key, for example `Gw.Context.ExtensionRegistry`. A context value is a stable API object. Its changing parts are `State<T>` fields, so consumers do not need `subscribe: true`.

## Consequences

One small dependency, made by the Lit team. Authors can use `@lit/context` directly. If it is replaced later, the `createGwContext` wrapper limits the change.
