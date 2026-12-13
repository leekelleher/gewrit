# 60. Packages can run code at load with an entryPoint

Status: accepted (12-12-2026). Supersedes ADR 34.

## Context

ADR 34 kept packages to manifests only, and said to add an `entryPoint` type when a package needs to run code at load. Two needs showed up: the theme must apply the stored scheme before the page shows, and a package may want to register extensions at run time.

## Decision

A new manifest type `entryPoint` has `api: () => import(…)`. The default export is `{ onInit(ctx) }`. `ctx` is the command context (`host`, `consume()`) and a `registry`. `onInit` may return a cleanup function.

The boot code starts them after all packages registered. They run in parallel, and boot waits for all of them before it sets `app.config`. One that throws is logged and shown as a notification, and the app starts anyway.

`ctx.registry` is a scoped registry: `register`, `registerMany`, `unregister`, `get` and `byType`. It remembers what the entry point registered. When the entry point manifest is unregistered, core calls the cleanup and then unregisters those extensions.

`ctx.consume()` of the app reads the app's own contexts directly: a context provider ignores requests from its own element.

## Consequences

A package still holds manifests only: the code is in the module that the entry point loads. Boot waits for entry points, so they must be quick. `GwEntryPointsManager` follows the registry, so an entry point that is registered later also runs.
