# 59. Built-in text is localized

Status: accepted (12-12-2026)

## Context

Commands run without an element, so they cannot use `GwLocalizeController`. Toast and confirm text would stay English.

## Decision

The built-in packages use `#key` labels and ship an English `localization` manifest. `peek()`, `stay()` and `confirm()` treat a `message`, `headline` or `confirmLabel` that starts with `#` as a term key (extends ADR 43, 45). Terms that need arguments are not possible there yet.

## Consequences

Commands can show translated messages. Text from a server (error messages) is not translated. A message that starts with `#` by accident is looked up as a term, and shows its key.
