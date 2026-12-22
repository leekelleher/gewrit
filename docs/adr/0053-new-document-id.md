# 53. The id of a new document

Status: superseded by ADR 108 (22-12-2026)

## Context

A new document needs an id on its first save. The md-editor prototype derives it from the front matter. A collection such as `notes` has no front matter.

## Decision

The document-browser package derives the id as `<date>-<slug>` from front matter at the start of the text. A `slug:` line with no value takes the slug of the `title`, and the slug is written into the text. When the id cannot be derived, or the document has no collection, a "Save as" dialog asks for a collection and an id. It starts with a guess: the date and the slug of the title or the first line. Ids are checked against the pattern of the API. Slugs spell `æ`, `ø` and `å` as `ae`, `oe` and `aa`.

## Consequences

Blog posts keep the date-and-slug ids of the prototype. Any other document can still be saved. A server that refuses the id (it exists) says so and nothing is overwritten.
