# 42. Panels

Status: superseded by ADR 93 (21-12-2026)

## Context

ADR 15 makes panels non-modal and docked, one at a time.

## Decision

A `panel` manifest has an element. `openPanel(host, alias)` returns a handle, `closePanel(host)` closes the open panel, and `togglePanel(host, alias)` opens a panel or closes it when it is the open one. The element gets `.manifest` and `.panel` (`{ close() }`). A panel has no data and no result: it reads shared state from contexts.

## Consequences

The API is small. A panel that needs input can read it from a context.
