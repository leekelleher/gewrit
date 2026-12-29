# 78. Storage has no server contract

Status: accepted (20-12-2026). Supersedes ADR 11, 52 and 65. Amended by ADR 125.

## Context

ADR 11 defined the server API in OpenAPI and mocked it with MSW. ADR 52 made `storage-http` the client of that API. But the `storageProvider` contract (ADR 51, 63) already is the repository layer: the app only knows its five methods. How a provider reaches its data is its own business. A PHP server (or any other) can ship a provider package with its own wire format. A shared HTTP contract in the repository only adds a spec, a mock, a service worker and a dependency.

## Decision

- Gewrit has no HTTP contract. `src/api/openapi.yaml`, `src/mocks/`, the MSW worker, the `msw` dependency, the `storage-http` package and the setting `storage-http.url` are removed.
- The `storageProvider` contract is the only storage interface. A back end is a package that registers a provider.
- `storage-local` is the built-in provider, and the default. The dev server and the end-to-end tests use it.
- Unit tests of code that uses storage use a fake in-memory provider (`fakeStorage()` in `src/packages/test-utils.ts`). Both it and the end-to-end tests take their documents from `src/test-fixtures/documents.ts`. The end-to-end tests write them to `localStorage` when a spec asks for it. A fresh app has no documents.

## Consequences

- One dev dependency fewer, and no service worker in the build.
- The first server package (Phase 14, later 15) decides its own API.
- The mock server's `Could not reach the server.` error is gone. Providers choose their own messages for `failed`.
