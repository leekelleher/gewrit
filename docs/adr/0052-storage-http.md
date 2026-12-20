# 52. storage-http talks to api/ next to the page

Status: superseded by ADR 78 (20-12-2026). ADR 65 made the URL a setting.

## Context

The first provider speaks the server API of ADR 11.

## Decision

`storage-http` calls `api/` relative to `document.baseURI`. The `ETag` of a document is its version. `If-Match: *` (`GW_ANY_VERSION`) overwrites. HTTP 400, 404, 409 and 412 become `invalid`, `not-found`, `exists` and `conflict`. Anything else, and a network error, is `failed`. The message is the title and the detail of the problem document. There is no setting for the URL yet. The weight is 10.

## Consequences

The PHP server, the mock and any other server use the same path. A site that needs another URL can ship its own provider package. A settings mechanism for packages can come when a second need appears.
