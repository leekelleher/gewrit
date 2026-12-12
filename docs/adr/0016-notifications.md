# 16. Notifications as toasts

Status: accepted (12-12-2026)

## Context

Commands and storage need to report results without blocking the editor.

## Decision

Toasts appear at the bottom right in an `aria-live` region. `peek` closes by itself. `stay` remains until dismissed. (A default, not discussed in detail.)

## Consequences

Simple and accessible. The placement can change in a later phase.
