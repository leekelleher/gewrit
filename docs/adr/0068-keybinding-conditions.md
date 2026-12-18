# 68. Keybindings use conditions, not a scope

Status: accepted (18-12-2026). Supersedes ADR 48.

## Context

`scope: 'editor'` was the first condition (ADR 48). With ADR 67 it is one mechanism too many.

## Decision

`keybinding.meta.scope` is removed, with no shim: the project has no release yet. The markdown package binds its keys with `conditions: [{ alias: 'Gw.Condition.EditorFocused' }]`. The controller no longer takes the editor context. It takes the command context for the conditions.

## Consequences

Tab and Enter still stay out of the toolbar and the modals. Any package can scope a key in the same way, and by any condition.
