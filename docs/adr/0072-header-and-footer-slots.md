# 72. Header and footer slots

Status: accepted (18-12-2026)

## Context

The header held the toolbar only. The footer held chord text that the app drew itself (ADR 70). The document name and the unsaved marker had nowhere to go, and extensions could not add to the footer.

## Decision

Two new manifest types, `headerItem` and `footerItem`. Both are element manifests (`elementName`, `element`). The shell renders each in a slot, highest weight first, and the slot honours `conditions` (ADR 67).

The header shows the `headerItem` slot at the left and the toolbar at the right. The footer is a status line (`role="status"`) with the `footerItem` slot. The header and footer items do not get a default element: each manifest names its own.

## Consequences

The shell has four slots (header, toolbar, editor, footer). A footer item that changes its text is announced as a status. A long header item is cut off, not wrapped. A package decides its own look, with the `--gw-*` tokens.
