# 87. The top layout and light dismiss of modals

Status: accepted (21-12-2026)

## Context

A command palette sits near the top of the page, as in VS Code, so that the list can grow downwards without the box moving. It also closes when the user clicks outside it. ADR 41 had two layouts, `dialog` (centred) and `drawer`, and Escape was the only way to dismiss a modal.

## Decision

A third layout, `top`: the dialog is centred across the page, with its top edge 10% of the viewport height down.

A new option, `lightDismiss`, on `GwModalOptions` and in the defaults of a `GwModalToken`. When it is true, a click on the backdrop closes the modal, and the modal resolves to `undefined`, as it does for Escape. A click on the content does not. The default is false: the modals that ask something (confirm, save as, conflict) and the drawer stay as they were.

The palette uses `{ layout: 'top', lightDismiss: true }`.

## Consequences

Any modal can opt in. A backdrop click is a click whose target is the `<dialog>` itself, so content that does not fill the dialog would count as outside: modal elements must fill it. Touch screens and a modal with unsaved input may want the default of false. This amends ADR 41.
