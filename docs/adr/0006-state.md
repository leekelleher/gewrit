# 6. A small built-in observable instead of RxJS

Status: accepted (12-12-2026)

## Context

The registry, contexts and app state all need to notify consumers of changes. RxJS is large and would become part of the extension API.

## Decision

`State<T>` has `get()`, `set()` and `subscribe(observer) -> unsubscribe`. It notifies only on change (`Object.is`). A Lit `ObserveController` is added in Phase 3.

## Consequences

No dependency, and the primitive is easy to test. TC39 signals could replace it later behind the same API.
