# 114. The `workspace` type

Status: accepted (28-12-2026)

## Context

The shell showed the first `editor`. A form is not an editor engine: it is made of fields, and holds an engine for the body.

## Decision

A new core type, `workspace`: an element with conditions. While one is active, the shell renders the one with the highest weight in its main region, or else the `editor`. The app follows workspaces once its contexts exist, so a condition can read them. A document is what you edit, a workspace is where you edit it, and a form is one kind of workspace.

## Consequences

The core knows nothing of documents or forms. A workspace can hold the engine of the site with a slot for `editor`. It sets `--gw-editor-field-sizing: content`, and the textarea engine then grows with its text (`field-sizing`, in browsers that have it).
