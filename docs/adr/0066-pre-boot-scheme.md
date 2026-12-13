# 66. The page applies the chosen colour scheme before the app boots

Status: accepted (13-12-2026). Amends ADR 64.

## Context

The theme entry point (ADR 64) applies the scheme when the app starts. Until then the page is blank and white, and the shell can paint in the system scheme. A user who chose dark mode saw a flash of light mode on every reload. CSS cannot read the choice: it is in `localStorage`.

## Decision

`src/index.html` has a small classic inline script in the `<head>`. It reads `theme.scheme` from `gewrit:settings` and sets `--gw-color-scheme` on `<html>` when the value is `light` or `dark`. It ignores any error. The page's CSS gives `<html>` the same `color-scheme` rule as the shell, and the shell's background for the moment before the shell exists. The background uses plain selectors on the token in the `style` attribute and on `prefers-color-scheme`, not `light-dark()`: the build rewrites `light-dark()` in a way that fails when `color-scheme` is a `var()`. The theme entry point stays the source of truth: it applies and follows the setting once the app is up.

## Consequences

The page knows one setting key of one package, and the storage key of the settings. This is the only place where the core knows it. If the storage format of settings changes, this script changes too. The background colour repeats `--gw-bg`.
