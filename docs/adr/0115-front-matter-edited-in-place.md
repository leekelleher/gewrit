# 115. Front matter is edited in place

Status: accepted (28-12-2026)

## Context

A form must not damage a file that other tools wrote: it can have comments, keys without a field, and a style of its own.

## Decision

The `yaml` library parses the block, and the form replaces only the source range of the value that changed. Quotes that the author chose stay. A text that YAML 1.1 reads as another type is quoted, except a date. YAML that does not parse, or a block that is not a map of keys, shows as text with a message. A value that its field cannot show is kept, read only, until the user replaces it.

## Consequences

`yaml` (ISC) loads with the form only. A comment inside a value that changes, such as between the items of a list that shrinks, can be lost. A plain input writes one value at a time, so undo works in each input, and does not cross a switch between form and text.
