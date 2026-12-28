# 122. A stable command host and status region

Status: accepted (28-12-2026)

## Context

A change of workspace removes the toolbar and the footer. A command could then hold a `host` that is gone, and a `peek()` message could be lost for screen readers.

## Decision

A command runs with a container in `gw-app` as `host`, not with the element that invoked it. `consume()` still reads from around the invoking element while it is connected, for execution and for whether it is enabled. `gw-app` has the live region for the status, and `gw-status` is for the eye only. The palette remembers the focused element itself.

## Consequences

Amends ADRs 37 and 102. `host` means an element inside the app. A command cannot tell which element invoked it.
