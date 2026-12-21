# 56. The theme package and the color-scheme token

Status: accepted (12-12-2026). ADR 64 replaces the toolbar element and the storage key. ADR 99 adds the accent tokens.

## Context

The prototype toggles light and dark mode and remembers it. A package cannot run code at load, and the shell sets its own `color-scheme`, which stops a page-level setting from reaching it.

## Decision

The shell's `color-scheme` is `var(--gw-color-scheme, light dark)`: it follows the system, unless the page sets the token. The `theme` package has a `gw-theme-toggle` toolbar element. It wraps the core toolbar button, and applies the stored choice (`localStorage`, key `gewrit:theme`) to the page when it connects, which is at boot. The command `Gw.Command.Theme.Toggle` flips light and dark, starting from the system scheme.

## Consequences

The page can show the system scheme for a moment before the package loads. Another theme package can set the same token.
