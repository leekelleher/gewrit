# 112. Content types and property editors

Status: accepted (28-12-2026)

## Context

A document is plain text (ADR 108). Some documents have structure, such as a blog post, a jigsaw puzzle or a movie review. The user wants to write those in a form.

## Decision

A new package, `forms`, adds two manifest types. A `contentType` names a collection, its fields, whether it has a body, and a filename pattern such as `{date}-{title}`. A `propertyEditor` is the element of a field. There are no data types: each field names a property editor and holds its settings. Eight editors are built in: text, multi-line text, number, date, yes/no, choice, tags and rating. The package registers a command "New …" for each content type. An empty field has no key. Nothing is validated, so a save is never blocked. The default app has no content types: `examples/content-types` shows them.

## Consequences

ADR 108 keeps its rule for every other collection. A content type is data, so a site owner writes a small package for it. The labels of the "New …" commands are not localized. Repeated groups of fields are left out.
