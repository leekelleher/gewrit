# 10. Storage through storageProvider extensions

Status: accepted (12-12-2026)

## Context

Documents come from a server, or from the browser when there is no server.

## Decision

A `storageProvider` manifest has an api with `list`, `read`, `save` and `create`. Each document has an opaque `version` for conflict checks. The first providers are `local` (localStorage) and `http` (the Gewrit server API).

## Consequences

Gewrit runs with no server at all. Other back ends (for example the File System Access API) can be added as extensions.
