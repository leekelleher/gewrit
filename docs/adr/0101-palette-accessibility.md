# 101. Palette keys, a row count, and live regions that stay

Status: accepted (21-12-2026)

## Context

The palette is a combobox with a listbox (ARIA APG). An automated check (axe, in Playwright) found that `<footer role="status">` is not an allowed role. The palette also had no way to jump through a long list, and it did not say how many rows match. Its loading and empty messages were live regions that came and went with the text, which screen readers can miss.

## Decision

- PageUp and PageDown move the active row by the rows in view, and stop at the ends. The arrow keys still go round. Home and End stay with the text in the field, as in the APG combobox pattern.
- One live region (`role="status"`) is always in the palette. It holds "Loading…", "No matches." or the count of rows ("5 results"). The count is hidden from the eye.
- The footer has no role. An item that reports something is a live region itself (the pending chord is). This amends [ADR 72](0072-header-and-footer-slots.md) and [73](0073-chord-status-footer-item.md).
- `tests/e2e/accessibility.spec.ts` runs axe on the open palette. Dev dependency: `@axe-core/playwright`.

## Consequences

Axe finds a part of the problems. A pass with a screen reader by hand is still needed. The next step moves the name of the document to the footer and adds a status item; both follow this rule.
