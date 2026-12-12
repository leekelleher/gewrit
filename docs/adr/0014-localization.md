# 14. Localization arrives with the extension API

Status: accepted (12-12-2026)

## Context

A `localization` manifest type needs the registry, and strings are expensive to retrofit.

## Decision

Phase 4 adds the `localization` manifest type and `localize.term()`. All shell and built-in strings go through it from the start. Only English ships.

## Consequences

Adding a language later is one more manifest.
