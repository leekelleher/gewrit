# 39. Toolbar items

Status: accepted (12-12-2026). ADR 81: the label and the icon can come from the command.

## Context

Every toolbar button would need an element, but most are an icon that runs a command.

## Decision

`toolbarItem` has `meta: { command, label, icon? }`. Without `elementName`, the slot renders `gw-toolbar-button`: a button that shows the icon (or the label text), uses the label as tooltip and accessible name, runs the command, and is disabled while the command is not enabled. A label that starts with `#` is a localization key (ADR 45). A package can still give its own `elementName`.

## Consequences

Most toolbar items are data only. Icon-only buttons are labelled for assistive technology.
