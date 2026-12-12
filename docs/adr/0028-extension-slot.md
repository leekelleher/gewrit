# 28. Extension slot

Status: accepted (12-12-2026)

## Context

Each shell region (toolbar, editor) shows the extensions of one type.

## Decision

`<gw-extension-slot type="…" [single]>` renders an element for every manifest of the type, in order. With `single` it renders only the first. It awaits the manifest loader, creates `elementName` and sets `.manifest` on the element. Elements are kept while their manifest stays registered. A loader that fails is logged with `console.error` and skipped. The slot has `display: contents`.

## Consequences

One tested element serves every list region, and extensions can use it in their own UI. Regions cannot wrap each item in their own markup.
