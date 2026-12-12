# 7. Extension packages from a static config

Status: accepted (12-12-2026)

## Context

The client is static and the server is optional, so extensions cannot depend on a server API to be found.

## Decision

A package is an ES module that exports `{ name, extensions: Manifest[] }`. At boot the app reads a static `gewrit.config.json` that lists package URLs (local paths or a CDN). Built-in packages use the same path. Manifest `element` and `api` entries load lazily.

## Consequences

Adding an extension needs no rebuild. A server can generate the config, but nothing requires it.
