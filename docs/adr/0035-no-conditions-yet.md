# 35. Conditions are deferred

Status: superseded (18-12-2026). ADR 67 adds conditions.

## Context

The roadmap listed conditions for Phase 4. Umbraco uses them to show an extension only when something is true.

## Decision

Phase 4 has no conditions. A command says when it can run with `isEnabled()` (ADR 37), and that covers the first needs.

## Consequences

The manifest base does not change when conditions arrive: a `conditions` field and a `condition` manifest type can be added. Moved to "Later" in the roadmap.
