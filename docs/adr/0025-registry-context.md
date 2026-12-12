# 25. The registry is provided by context

Status: accepted (12-12-2026)

## Context

The registry could be a module singleton (as in the Umbraco backoffice) or an instance that is passed around.

## Decision

`<gw-app>` creates the registry and provides it as `GW_EXTENSION_REGISTRY_CONTEXT`. Slots consume it. `app.registry` is also a public readonly property, so boot code can register packages. There is no module singleton.

## Consequences

Each test makes its own registry, so tests share no state. Several Gewrit instances can live on one page. Code that is not an element needs the registry passed in.
