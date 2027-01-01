# 144. Dialogs have a name

Status: accepted (01-01-2027)

## Context

A `<dialog>` without a name is announced as only "dialog" (WCAG 4.1.2). The automated check did not report it.

## Decision

- A `modal` manifest can have `meta.label`, as a `panel` has. `openModal()` passes it, or else the `name`, and the modal host sets it as `aria-label`.
- The modals of the app set a label.

## Consequences

The modal of a package has a name without a change: its manifest `name`, which is not translated.
