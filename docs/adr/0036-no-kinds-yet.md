# 36. Kinds are deferred; types have default elements

Status: accepted (12-12-2026)

## Context

The roadmap listed kinds (preset manifest parts) for Phase 4. The first need is small: a toolbar button should not need its own element.

## Decision

There are no kinds. A slot uses the default element of a manifest type when `elementName` is missing. `toolbarItem` defaults to `gw-toolbar-button`.

## Consequences

Authors write a toolbar item as plain data. A general merge of presets can come later. Moved to "Later" in the roadmap.
