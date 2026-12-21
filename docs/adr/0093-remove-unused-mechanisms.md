# 93. Remove the mechanisms that nothing uses

Status: accepted (21-12-2026). Supersedes ADR 42.

## Context

Phase 11 made the palette the entry point. A review of the app (the consistency pass) listed what core offers and no built-in package uses. Only the end-to-end fixture used panels and the `drawer` layout. Three small options had no reader.

## Decision

These go:

- The `panel` type, `GwPanelManager`, `gw-panel-host`, `openPanel()`, `closePanel()` and `togglePanel()` (supersedes ADR 42).
- The `drawer` modal layout. The layouts are `dialog` and `top` (amends ADR 41).
- `meta.sorted` of a `paletteSource`. A source orders its own rows (amends ADR 83).
- `meta.label` of a `setting`, and the three terms that only it used. There is no settings screen. The screen adds the field with its first reader (amends ADR 61).
- `GwSettingsManager.reset()`. Nothing called it (amends ADR 61).
- The `focusEditor` option of `GwCommandController.run()`. The palette focuses the editor itself (amends ADR 82).
- The `export` of four names that only their own file used: `DateFormat` (removed, it had no user), `INDENT`, `HashTarget` and `Scheme`.

The footer slot stays. The pending-chord indicator uses it, and it is the place for status later.

## Consequences

An external package that used a panel or the `drawer` layout must change. There is no release yet. A panel can come back as a package, or as an extension type, when a package needs it.
