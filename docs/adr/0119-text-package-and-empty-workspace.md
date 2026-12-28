# 119. The text package and the empty workspace

Status: accepted (28-12-2026)

## Context

With the workspace at the top, something has to show plain text, and something has to show when no package does. The `textarea` package handles plain text, not Markdown.

## Decision

The package is `text`. It has `Gw.Workspace.Text` (weight -10), which shows the editor engine of the site, and `Gw.EditorEngine.Textarea`. The core has `Gw.Workspace.Empty` (weight -100).

## Consequences

A site config lists `packages/text.js`. Another engine only registers an `editorEngine` with a higher weight.
