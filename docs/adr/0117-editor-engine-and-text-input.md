# 117. Editor engine and text input

Status: accepted (28-12-2026)

## Context

"Editor" meant the registered engine, any focused input, the holder of that input, and a property editor. Names follow meaning first: an Umbraco word stays only where the concept matches.

## Decision

The type `editor` is `editorEngine`. What commands act on is a text input: `GW_TEXT_INPUT_CONTEXT`, `GwTextInputApi`, `textInputCommand()` and `Gw.Condition.TextInputFocused`.

## Consequences

Renames the public API of ADRs 44, 49, 67 and 98. There are no aliases: the API may break until 1.0.
