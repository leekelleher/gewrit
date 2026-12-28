# 121. Arguments and handles are not contexts

Status: accepted (28-12-2026)

## Context

"Context" named a shared API, the argument of a command, and what closes a modal.

## Decision

Only the shared API is a context. The types are `GwHostArgs`, `GwConditionArgs`, `GwEntryPointArgs` and `GwModalHandle`.

## Consequences

Amends ADR 97. Extensions in plain JavaScript do not change.
