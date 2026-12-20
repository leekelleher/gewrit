# 57. storage-local keeps documents in the browser

Status: accepted (12-12-2026). ADR 79 makes the collections a setting.

## Context

Gewrit should work with no server (ADR 10).

## Decision

`storage-local` keeps one `localStorage` entry per document: `gewrit:local:<collection>/<id>`, holding `{ text, version }` with an integer version. The collections are `blog` and `notes`, as in the mock. It checks versions and ids like the server does. The weight is the default, below storage-http.

## Consequences

The app behaves the same with or without a server. `localStorage` has a small quota, and a full storage is reported as `failed`.
