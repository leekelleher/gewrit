# 95. One overlay list, and isModalOpen()

Status: accepted (21-12-2026). Amends ADR 29 and 41.

## Context

The modal manager and the notification manager each kept a `State` of entries, a deferred `closed` promise and a guard against closing twice. They used two verbs for the same act (`open` and `add`), and two option types for the modal were the same. Two packages read the raw entries of the modal manager: the palette looked for itself by element name, and `Save` refused to run while any modal was open. That was the only reason `GW_MODAL_MANAGER_CONTEXT` was public.

## Decision

- `GwOverlayList` holds the entries and makes the handle (`close()` and `closed`). Both managers use it. The hosts stay separate, because they render differently.
- Both managers have `open()`. `GwNotificationManager.add()` becomes `open()`.
- `GwModalDefaults` is gone. `GwModalToken` takes `GwModalOptions`.
- `isModalOpen(host, alias?)` is next to `openModal()`. Without an alias, it tells whether any modal is open. The palette finds its own modal by alias (the manifest on the element), not by element name.
- `GW_MODAL_MANAGER_CONTEXT` and `GwModalManager` leave the public API.

## Consequences

An external package that read the modal manager must use `isModalOpen()`. There is no release yet.
