# 15. Modals and panels

Status: accepted (12-12-2026)

## Context

Some actions need the full attention of the user (a file listing). Others work on the text and must not cover it (inserting a date).

## Decision

**Modals** use the native `<dialog>`, trap focus and cover the editor. A modal has a `dialog` layout (centred) or a `drawer` layout (right side, full height). `openModal()` returns a promise with the result. **Panels** are not modal. They dock on the right, the editor shrinks beside them and stays usable, and only one is open at a time.

## Consequences

Two mechanisms, each with one clear purpose.
