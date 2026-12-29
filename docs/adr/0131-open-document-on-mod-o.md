# 131. "Open document" is on `Mod+O`

Status: accepted (29-12-2026). Amends ADR 83 and ADR 94.

## Context

"Open document" was on `Mod+P`, as quick open is in VS Code. `Mod+O` is what most applications use to open a file.

## Decision

"Open document" is on `Mod+O`. `Mod+P` is free.

## Consequences

The app stops the browser's own "Open file" on `Mod+O`, and `Mod+P` prints the page again.
