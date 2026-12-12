# 22. Observe controller

Status: accepted (12-12-2026)

## Context

Elements must re-render when a `State<T>` changes, and must not leak subscriptions.

## Decision

`GwObserveController<T>(host, source?, callback?)` subscribes on `hostConnected` and unsubscribes on `hostDisconnected`. It calls the callback and `requestUpdate()` on every value. `.value` reads the current value. `.observe(other)` swaps the source, which covers a context that arrives after connect.

## Consequences

Elements read `.value` in `render()`. There is no automatic dependency tracking: each source is observed on purpose.
