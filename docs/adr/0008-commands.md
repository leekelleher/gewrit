# 8. Commands are a core extension type

Status: accepted (12-12-2026)

## Context

The same action (for example "insert UUID") should be reachable from the toolbar, a shortcut and later a command palette, without duplicate code.

## Decision

A `command` manifest has an alias and an api with `execute(ctx)` and an optional `isEnabled`. `toolbarItem` and `keybinding` manifests refer to a command by alias.

## Consequences

One registration per behaviour. Toolbar items and shortcuts become thin data.
