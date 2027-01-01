# 138. Markdown links

Status: accepted (01-01-2027)

## Context

Bold and italic had commands, and a link did not. GitHub's editor makes a link when a URL is pasted over a selection.

## Decision

- `markdown` gets `Gw.Command.Markdown.Link` on `Mod+K L`. `Mod+K` alone starts the other two-step shortcuts.
- One `http` or `https` address that is pasted over a selected text makes `[text](url)`, in one undo step. There is no setting.
- `Ctrl+Shift+V` pastes the address itself.
- The paste is also plain over a URL, over the address of a link, over several lines, in the front matter and in a one-line field.
- An `entryPoint` listens for the paste, as `media` does. The text input contract does not change.

## Consequences

A paste event does not say which keys made it, so the entry point follows Shift. `Shift+Insert` stays a normal paste. A paste in a code block also makes a link. The front matter check is a copy of the one in `media`, because packages do not import each other.
