# 9. An engine-neutral editor contract

Status: accepted (12-12-2026)

## Context

Commands such as "insert date/time" must keep working when the textarea is replaced by a richer engine.

## Decision

The `GW_EDITOR_CONTEXT` API offers `getText`, `setText`, `getSelection`, `replaceSelection`, `focus` and an observable `text`. The first engine is a plain textarea with no highlighting. A CodeMirror 6 engine is planned for a later phase, behind the same contract.

## Consequences

Commands never touch the DOM. The textarea engine is small, and highlighting waits until the architecture is stable.
