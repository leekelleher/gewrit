# 132. Header, toolbar and footer names stay

Status: accepted (30-12-2026)

## Context

The roadmap asked whether `headerItem` and `toolbarItem` should be `headerApps`, as in Umbraco. No built-in package uses `headerItem` since [ADR 102](0102-status-in-the-footer.md), and a `toolbarItem` can have an element of its own.

## Decision

- `headerItem`, `toolbarItem` and `footerItem` stay, and so do both types of the header.
- Each region has a purpose: the header holds identity or context, the toolbar holds actions, and the footer holds state.
- Not `headerApp`: "app" already means Gewrit itself. Not `statusbarItem`: the item that shows `peek()` is the status. Not `utility`: it would clash with the `utilities` package.

## Consequences

No API change. `docs/extending.md` says what belongs in each region.
