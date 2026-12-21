# 41. Modals: tokens and openModal()

Status: accepted (12-12-2026). ADR 87 adds the `top` layout and `lightDismiss`. ADR 93 removes the `drawer` layout. ADR 95 adds `isModalOpen()`.

## Context

ADR 15 and ADR 29 describe modals and the manager. Authors need a typed way to open one.

## Decision

A `modal` manifest has an element (`elementName`, lazy `element`). A `GwModalToken<Data, Value>(alias, { layout })` names it and carries the types. `openModal(host, token, data)` loads the element, sets `.manifest`, `.data` and `.modal` (`{ close(value?) }`) and opens it in the modal manager. It resolves to the value from `close(value)`, or to `undefined` when the modal is dismissed (Escape). A dismissed modal does not reject. It rejects when the host is outside the app or the alias is not a modal.

## Consequences

Cancel is a normal result, so callers need no try/catch. The result type comes from the token, without casts.
