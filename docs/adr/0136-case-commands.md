# 136. Case commands

Status: accepted (30-12-2026). Extends [ADR 135](0135-text-packages.md).

## Context

To change the case of a selection is a common edit, and no command did it.

## Decision

- `text-transform` gets `Gw.Command.TextTransform.UpperCase` and `LowerCase`, in the language of the page.
- No Proper Case and no Sentence case. Both guess, and damage names and acronyms.
- With only a caret, they do nothing, unlike the other commands of the package. They have shortcuts, and a whole document is easy to change by accident.
- The new text stays selected.
- The shortcuts are those of Notepad++: `Mod+Shift+U` and `Mod+U`, with `Gw.Condition.TextInputFocused`.

## Consequences

While a text field has the focus, `Mod+U` does not open the source of the page. Other editors use `Mod+U` for underline, and some Linux systems use `Ctrl+Shift+U` to type Unicode characters, so the upper case shortcut may not reach the page there.
