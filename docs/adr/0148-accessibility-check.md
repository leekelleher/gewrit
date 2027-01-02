# 148. An accessibility check for Markdown

Status: accepted (01-01-2027).

## Context

ATAG 2.0 B.3.1 and B.3.2 ask for help to find and repair accessibility problems, and B.4.1 for that help to be on by default.

## Decision

- A new package, `accessibility`, with one command, "Check accessibility", and one panel ([ADR 128](0128-panels-return.md)). The default app loads it.
- Three checks, each on what text alone can tell: an image without alt text, a heading that skips a level (the page title counts as level 1), and a link without text or with vague text.
- The checks skip front matter, fenced code and inline code. They are pure, and live in `checks.ts`.
- The panel gives the line, the problem and the repair. A problem that is chosen is selected in the text, and the panel stays open, except where it covers the text.
- The list follows the text: the checks run again shortly after a change. A dialog would close to show the text, and would have to be run again for the next problem.
- An empty result says that these checks found nothing, and the panel always links to the writing guide.

## Consequences

The list of vague words is English only. Reference links, HTML elements and underlined headings are not read, so a heading after an underlined one can be reported as skipped. Indented code and HTML comments are read as text. It checks the focused text input, so in a form that has to be the body. An image that is decorative is reported too: only the author knows.

A browser does not scroll to a selection that a script makes. So an engine can offer `GwTextInputApi.revealSelection()`, which scrolls to it. The textarea engine does, and the check calls it. The multi-line fields of a form do not yet. `setSelection()` does not scroll: it also puts back the caret when another tab changes the text.
