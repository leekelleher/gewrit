# 11. The server API is defined in OpenAPI and mocked with MSW

Status: superseded by ADR 78 (20-12-2026)

## Context

The server may be written in PHP first, and in other languages later. It needs a contract that can be checked.

## Decision

`src/api/openapi.yaml` is the source of truth for the HTTP contract. Conflict checks use `ETag` and `If-Match` (412 on mismatch, 428 when missing). Errors use `application/problem+json`. MSW mocks the API in development, in tests and in the end-to-end build (`VITE_MOCK_API=true`).

## Consequences

The md-editor prototype answered 409 on a stale save. Gewrit uses the standard 412 instead. Handlers are written by hand against the spec for now.
