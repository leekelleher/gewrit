# 147. A message asks for alt text

Status: accepted (01-01-2027).

## Context

ATAG 2.0 B.1.1.2 asks that content an authoring tool adds by itself is accessible, or that the author is asked for what is missing. An image insert from `media` writes `![](url)`, and said nothing about the empty text.

## Decision

- After an insert of one image without alt text, `media` shows "Describe the image between the brackets" with `peek()`.
- After several, it asks for the alt text of each image, and names "Check accessibility" when that command is registered.
- It says nothing in front matter, where only the URL goes, or when the selected text became the alt text.

## Consequences

Nothing blocks: an empty alt text is right for a decorative image, and the author decides. `media` knows the alias of the check, and works without it.
