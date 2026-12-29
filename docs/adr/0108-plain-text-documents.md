# 108. Documents are plain text

Status: accepted (22-12-2026). ADR 112 brings forms back, for collections with a content type.

## Context

The documents package held rules for a blog: a template with front matter, and an id made from its date and slug. `storage-local` read front matter a second time, for titles. YAML front matter means something only in a Markdown blog post.

## Decision

A new document is empty. For its first save the user chooses a collection and types a filename, which is the id. A taken filename asks again. `storage-local` lists ids only. In `GwDocumentSummary` the `title` is optional and `date` is gone.

## Consequences

Documents work for any text. The template and the id from front matter are gone until Phase 13 (later 14) brings them back in a package of their own.
