# 106. Packages provide contexts

Status: accepted (22-12-2026)

## Context

Only `<gw-app>` could provide a context, so a shared API had to live in the core. Entry points start all at once: one that provided a context could be too late for another that reads it.

## Decision

A new manifest type, `context`. Its module exports a factory that returns `{ context, value, stop? }`. The app creates them at boot, after the packages and before the entry points, one after the other, highest weight first. `stop` runs when the app disconnects. One that fails, or that repeats a context, is reported like a failed entry point.

Slots render before the contexts exist. A `ContextRoot` above the app keeps the requests of consumers that subscribe, and answers them when the context arrives.

## Consequences

A package can own a shared API. A consumer in an element must subscribe. A context that registers after boot is ignored.
