# 61. The setting type and the settings manager

Status: accepted (12-12-2026). ADR 93 removes `meta.label` and `reset()`.

## Context

Packages have no way to say what can be configured. The theme kept a raw `localStorage` key, and storage-http had a fixed URL.

## Decision

A manifest type `setting`, one per setting: `meta: { key, valueType, default, scope, options?, label? }`. The key starts with the name of the package (`storage-http.url`). `valueType` is `string`, `number` or `boolean`. `options` limits the allowed values. `label` is a term key for a later settings screen.

`scope: 'site'` means only the site owner sets it (ADR 62). `scope: 'user'` means the user's own value wins over the site's.

The core `GwSettingsManager` (context `GW_SETTINGS_CONTEXT`) has `get`, `observe`, `set` and `reset`. A value comes from the user (`user` scope only), else the site, else the default. A value of the wrong type or outside `options` is ignored with a warning. `set` throws for an unknown key, a `site` setting, or a bad value. Values of the user are one JSON object in `localStorage` (`gewrit:settings`). If it cannot be saved, the value applies until the page closes.

## Consequences

Settings are extensions, so the registry lists them and a settings screen can render them later. There is no settings UI yet. A stored value does not need its manifest until it is read.
