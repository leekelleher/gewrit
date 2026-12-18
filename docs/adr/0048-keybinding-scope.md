# 48. Keybindings can be scoped to the editor

Status: superseded (18-12-2026). ADR 68 replaces the scope with a condition.

## Context

Markdown needs Tab and Enter. A shell-wide Tab binding would stop keyboard users from leaving the editor, and would break modals and the toolbar.

## Decision

`keybinding.meta.scope` is `'editor'` or absent. A scoped binding only matches when the key press comes from inside the active editor (`editor.current.element` is in `event.composedPath()`) and the editor is in edit mode (ADR 49). When a scoped binding does not apply, the unscoped bindings still get their turn. The controller also ignores a key press while an input method is composing (`event.isComposing`).

## Consequences

Packages can bind plain keys such as Tab and Enter without taking them from the rest of the app. This is a first, narrow step towards conditions (ADR 35).
