# 113. The document manager holds the text

Status: accepted (28-12-2026). ADR 143: Tab reaches the keybindings.

## Context

The document manager read the text from the active editor (ADR 50). A form has many inputs, and the active editor is only the one with the focus.

## Decision

The manager holds the text. A view shows it: the view that was attached with `attach()`, or else the active editor. A view implements `GwDocumentView`, and reports changes with `edit()`. `GW_EDITOR_CONTEXT` means the focused input. In a form, every text input is an editor, so commands act on it. Tab, and Enter in a one-line field, do not reach the keybindings. A view can suggest the filename of a first save, and then the collection is fixed.

## Consequences

Amends ADR 50. An editor engine does not change. A switch between text and form cannot lose text, because no view owns it. A command that works on the document no longer needs a focused editor.
