# 118. A workspace is the top level

Status: accepted (28-12-2026)

## Context

The shell showed a `workspace` in place of the `editor` (ADR 114). The two rules for one region were confusing.

## Decision

`gw-app` shows exactly one `workspace`: the one with the highest weight whose conditions are true. A workspace owns the header, main and footer. The core offers `gw-workspace-layout`, which renders the header, toolbar and footer slots around the content.

## Consequences

Supersedes ADR 114 and amends ADR 72. No workspace shows before the contexts exist, because a condition may read one. A workspace without the layout has no toolbar.
