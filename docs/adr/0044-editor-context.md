# 44. The editor contract and holder

Status: accepted (12-12-2026)

## Context

ADR 9 defines `GW_EDITOR_CONTEXT`. The editor lives in the main region, but commands run from the toolbar and from keys, which are outside it.

## Decision

`GwEditorApi` has `text` (an `Observable<string>`), `getText`, `setText`, `getSelection` (`{ start, end }` offsets), `replaceSelection` and `focus`. `<gw-app>` provides `GW_EDITOR_CONTEXT`: a holder `{ current: State<GwEditorApi | undefined> }`. An engine sets `current` when it connects, and clears it when it disconnects. Commands read `current.get()`. Phase 4 has no engine; the textarea engine arrives in Phase 5.

## Consequences

A command works with any engine, and an `isEnabled` can follow `current`. An engine must clean up after itself.
