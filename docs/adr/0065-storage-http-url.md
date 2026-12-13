# 65. The server URL of storage-http is a setting

Status: accepted (12-12-2026). Amends ADR 52.

## Context

ADR 52 fixed the URL as `api/` next to the page.

## Decision

The site setting `storage-http.url` holds it. The default is `api/`. A relative value is relative to `document.baseURI`. A missing trailing slash is added.

## Consequences

A site can host the API elsewhere with one line in `gewrit.config.json`. The user cannot change it (`scope: 'site'`).
