# 49. The editor contract: selection, element and edit mode

Status: accepted (12-12-2026). ADR 67 changes `isEditing()` to the observable `editing`. ADR 143 removes the edit mode.

## Context

ADR 44 gave the editor contract `getSelection()` and `replaceSelection()`. Text commands also need to set the selection afterwards. Scoped keybindings (ADR 48) need to know which element is the editor. A Tab binding needs a way out of the keyboard trap.

## Decision

`GwEditorApi` gains `setSelection(start, end)`, `readonly element` and `isEditing()`. The textarea engine ports Scratchpad's edit mode: Escape leaves it, so that Tab moves the focus on. Any other key, or a click, enters it again. The engine takes the focus when it connects, and publishes itself as `editor.current`. `replaceSelection()` uses `execCommand('insertText')`, so that undo works, and falls back to `setRangeText`.

## Consequences

A command can replace a range and set the result selection in one undo step: select the range, replace it, then select the result. Another engine (CodeMirror) must offer the same three members. `execCommand` is deprecated but has no replacement for editing a textarea with undo.
