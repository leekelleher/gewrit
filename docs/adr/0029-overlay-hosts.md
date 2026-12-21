# 29. Overlay hosts and managers

Status: accepted (12-12-2026). ADR 95: the managers share one entry list.

## Context

ADR 15 and ADR 16 describe modals, panels and notifications. Phase 3 needs their layout, accessibility and behaviour, but not yet their public API.

## Decision

Three hosts (`gw-modal-host`, `gw-panel-host`, `gw-notification-host`) are each driven by a manager that `<gw-app>` provides as a context. Managers hold their state in `State`. `GwModalManager.open(element, { layout })` returns a handle with `close(value?)` and a `closed` promise. Modals use native `<dialog>` and `showModal()`, so they stack in the top layer, and Escape closes the top one. `GwPanelManager.open(element)` shows one panel, and replaces the open one. `GwNotificationManager.add(element, { duration? })` shows a toast in an `aria-live="polite"` region, and the toast closes itself after its duration or stays until it is closed.

## Consequences

Layout and accessibility are proven before extensions use them. Phase 4 adds the manifest types and the public API (`openModal()`, peek and stay) on top of the managers.
