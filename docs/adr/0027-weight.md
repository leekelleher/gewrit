# 27. Weight ordering in Phase 3

Status: accepted (12-12-2026)

## Context

Slots render lists such as the toolbar, so they need a fixed order. The roadmap had weights in Phase 4.

## Decision

`byType()` sorts by `weight` (default 0), highest first. Manifests of equal weight keep their registration order. Conditions and kinds stay in Phase 4.

## Consequences

Order does not depend on the alias. Authors control the order with weight, and with load order when weights are equal.
