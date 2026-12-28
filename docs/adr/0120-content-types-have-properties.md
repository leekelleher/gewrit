# 120. Content types have properties

Status: accepted (28-12-2026)

## Context

A content type had fields, and each field had a property editor. One thing had two names.

## Decision

`meta.fields` is `meta.properties`, `GwContentTypeField` is `GwContentTypeProperty`, the key `editor` of a property is `propertyEditor`, and a property editor element gets `.property`. `contentType` keeps its name. `gw-form-field` is the row in the form.

## Consequences

Amends ADR 112.
