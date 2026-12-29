# 75. The utilities package

Status: accepted (18-12-2026)

## Context

Phase 8 adds small commands that put text in the document: the date and time, and a UUID. They do not belong to Markdown, and a toolbar button for each would crowd the toolbar until Phase 9 (later 11) has a command palette.

## Decision

A built-in package `utilities` has the commands `Gw.Command.Utilities.InsertDateTime` and `Gw.Command.Utilities.InsertUuid`. They put the text at the caret with `GwEditorApi.replaceSelection`, and are enabled while there is an editor. Their keybindings are the chords `Mod+K D` and `Mod+K U`, with `Gw.Condition.EditorFocused`. There are no toolbar buttons.

The user setting `utilities.dateFormat` picks the date format: `iso` (`2026-12-18 14:05`, local time, 24-hour clock, the default), `date` (`2026-12-18`) or `locale` (`Intl.DateTimeFormat`, with the `lang` of the page). The UUID is `crypto.randomUUID()`: the browser has it on secure origins only (https and localhost).

## Consequences

The commands are reachable by keys only, until Phase 9 (later 11). A chord on `Mod+K` blocks the browser's own `Mod+K` while the editor has the focus. There is no settings screen yet, so the format is set in `gewrit.config.json` or in the browser's storage.
