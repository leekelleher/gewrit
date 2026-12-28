# 125. A documented HTTP API for storage

Status: accepted (28-12-2026). Amends ADRs 78 and 123.

## Context

The `storage-php` package needs no knowledge of PHP: it speaks JSON over `GET`, `PUT` and `DELETE`. ADR 123 called that API private, so a server in another language had to bring a package of its own.

## Decision

- The package is `storage-http`, and its setting is `storage-http.url`.
- Its README is the one description of the API. There is no OpenAPI file, mock server or test kit.
- `apps/storage-php` is the one server that follows it.
- The wire format stays as ADR 123 made it, and the server must be on the origin of the page.

## Consequences

Server authors can rely on the API, so a change to it now affects them. Before 1.0 it may still change. ADR 78 still holds in this: the `storageProvider` contract is the only storage interface of the app, and a back end may ignore this API and ship its own package.
