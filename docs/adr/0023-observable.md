# 23. Observable and select

Status: accepted (12-12-2026)

## Context

Consumers should observe a value without being able to set it. Slots need a derived list that notifies only when it changes.

## Decision

`Observable<T>` is a read-only interface (`get`, `subscribe`) that `State<T>` satisfies. `select(source, map, equals?)` derives an observable, and it notifies only when `equals` says the result changed. `shallowArrayEqual` compares arrays item by item.

## Consequences

A derived observable follows its source only while it has observers. Each `get()` recomputes the value.
