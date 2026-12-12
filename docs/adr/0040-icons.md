# 40. Icons

Status: accepted (12-12-2026)

## Context

A toolbar button needs an icon, and a package should not need to bundle an icon library or fetch a file for each icon.

## Decision

An `icons` manifest has a lazy `icons: () => Promise<{ default: Record<string, string> }>` that maps a name to SVG markup. `<gw-icon name="…">` loads all registered sets once, merges them (the higher weight wins for equal names) and renders the SVG with the text colour and size. It renders nothing for an unknown name, and is `aria-hidden`.

## Consequences

One manifest per package. The SVG is trusted code, like the package itself. A set that fails to load is logged, and the others still work.
