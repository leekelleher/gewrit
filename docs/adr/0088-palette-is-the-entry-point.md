# 88. The palette is the entry point

Status: accepted (21-12-2026). ADR 91 removes Browse and `Mod+Shift+K`. ADR 94 moves the palette into the core.

## Context

The toolbar had a button for Browse, New, Save, the theme and the menu. The palette lists every command, and Browse and Save have keys, so the buttons say the same thing a second time and crowd the toolbar.

## Decision

The built-in packages no longer add toolbar items for `document-browser` (Browse, New, Save), `theme` and `menu`. The toolbar keeps one button: the command palette. The commands stay, so the palette runs them, and a keybinding runs Browse (`Mod+Shift+K`) and Save (`Mod+S`). The menu panel opens with the command "Menu". The document name in the header still opens the browser.

## Consequences

New document and the theme have no key or button: the palette is the way to them. A package can add a keybinding or a toolbar item for any command. The `toolbarItem` type stays for extensions. This amends ADR 39, 56 and 76.
