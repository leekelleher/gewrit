# 64. The theme uses a setting and an entry point

Status: accepted (12-12-2026). Amends ADR 56.

## Context

ADR 56 had the theme apply the stored choice from its toolbar element, so the page could show the system scheme first. The choice was a private `localStorage` key.

## Decision

The choice is the user setting `theme.scheme` (`system`, `light` or `dark`; default `system`). An entry point applies it to the page, and follows the setting. The toggle command sets it. The toolbar button is the core button: the `gw-theme-toggle` element is removed. The old key `gewrit:theme` is not read any more (there is no release yet, so no migration).

## Consequences

The scheme applies before the page shows. Anything can read or change the scheme through the settings.
