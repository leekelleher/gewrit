# 149. Accessibility checks are extensions

Status: accepted (02-01-2027). Amends [ADR 148](0148-accessibility-check.md).

## Context

The three checks of "Check accessibility" were fixed in the package. A site with other rules had no way to add them.

## Decision

- The `accessibility` package declares an extension type, `accessibilityCheck`. The core does not change, as for `contentType`.
- One extension is one rule. The built-in checks are three extensions of the type.
- A check gets the raw text, and the prose with front matter and code covered at the same length.
- A finding carries its own message and repair advice. The panel adds the line.
- A check may answer with a Promise. An answer about an old text is dropped, and a check that fails is named in the panel.

## Consequences

The list waits for the slowest check. A check of another package runs with the rights of any extension, and gets the text on each run while the panel is open. A check that has not answered after 10 seconds counts as failed, so that it cannot hold back the others. Its work is not stopped.
