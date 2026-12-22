# 107. The core is a pure editor shell

Status: accepted (22-12-2026)

## Context

The core owned the document manager, the storage contract, the unload guard and the page title, though everything else was to be an extension.

## Decision

Documents and storage move to the `documents` package. The editor contract, `editorCommand` and `applyEdit` stay in the core. Other packages import the contract from `@gewrit/documents`, a second shared module in the import map, built as `documents.js`. The package provides the document manager as a `context` (ADR 106). The core does not import from packages, and lint checks it.

## Consequences

An app without documents is an editor and a palette. Extension authors import from a second module. This breaks the public API of 0.3.0.
