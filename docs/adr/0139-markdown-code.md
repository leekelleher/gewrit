# 139. Markdown code

Status: accepted (01-01-2027)

## Context

Bold, italic and links had commands, and code did not.

## Decision

- `markdown` gets `Gw.Command.Markdown.Code` on `Mod+E`, as in GitHub's editor.
- Text on one line gets backticks. With only a caret, it goes between two of them.
- Several lines, or a caret on an empty line, get a fence of three backticks around whole lines, with the indent of the first line and no language.
- The same command takes the backticks or the fence off.

## Consequences

While a text field has the focus, `Mod+E` does not go to the search field of the browser. Text that has a backtick still gets single backticks. A fence can be made inside another one, which Markdown does not allow.
