# 143. Tab moves the focus

Status: accepted (01-01-2027). Supersedes the edit mode of [ADR 49](0049-editor-contract-additions.md) and [ADR 67](0067-conditions.md).

## Context

Tab indented in the editor, and Escape then Tab left it. The app did not say so, which makes the editor a keyboard trap (ATAG 2.0 A.3.1.2).

## Decision

- Tab and Shift+Tab move the focus. `markdown` has no bindings for them, and no "Insert indent" command.
- `GwTextInputApi.editing` is gone. `Gw.Condition.TextInputFocused` is true while the focus is in the text input.
- "Indent line" and "Unindent line" are on `Mod+]` and `Mod+[`, and also on `Mod+K ArrowRight` and `Mod+K ArrowLeft`, for layouts where the brackets need AltGr.

## Consequences

An engine or extension that binds Tab must give a way out, and say what it is. Escape has no meaning in the editor. Form fields no longer keep Tab from the keybindings, which amends [ADR 113](0113-the-manager-holds-the-text.md).
