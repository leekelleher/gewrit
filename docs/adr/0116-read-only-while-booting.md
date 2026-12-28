# 116. The editor is read-only while the app boots

Status: accepted (28-12-2026)

## Context

The editor shows as soon as its package loads. The document manager, which keeps the drafts, comes later. Text typed between the two was lost when the page closed or reloaded.

## Decision

`GwEditorContext` has an optional `readOnly`. The app's holder says true from the start of `boot()` until it is done. The textarea engine then sets `readonly`, and `replaceSelection()` does nothing. `setText()` still works.

## Consequences

Typing waits for every package, context and entry point. An entry point that never finishes leaves the editor read-only. An engine from outside has to follow `readOnly` itself.
