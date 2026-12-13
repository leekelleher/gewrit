# 62. The site sets values in gewrit.config.json

Status: accepted (12-12-2026)

## Context

A site owner must be able to configure packages without editing code, for example the server URL of storage-http.

## Decision

`gewrit.config.json` gets an optional top-level `settings` map, next to `packages`: `{ "storage-http.url": "/api/" }`. Keys match the `setting` manifests. Values are strings, numbers or booleans; anything else fails to load the config. `loadConfig()` always returns `settings` (empty by default).

The boot code gives them to the settings manager before it loads the packages, because entry points and providers read them.

## Consequences

The `packages` array does not change. Keys are not tied to the order or URL of a package.
