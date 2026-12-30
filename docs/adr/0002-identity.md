# 2. Gewrit is an extensible editor shell

Status: accepted (12-12-2026). ADR 94 adds the command palette to the core. ADR 97 trims the public API to what authors use. [ADR 137](0137-identity-wording.md) supersedes its wording, not its architecture.

## Context

Two earlier attempts stalled. php-nanocms was bound to PHP and SQLite and had a rigid plugin system. wip-gewrit had a shell but no extension system and borrowed too much from the Umbraco backoffice.

## Decision

The core contains only the shell and the extension system. The text editor, Markdown support, utilities, storage and collections are all extensions. The shell starts as an empty toolbar.

## Consequences

The core stays small enough to stabilise first. Every feature has to go through the public extension API, so the API is tested by real use.
