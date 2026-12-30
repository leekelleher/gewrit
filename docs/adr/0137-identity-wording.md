# 137. A minimalist, local-first place to write

Status: accepted (30-12-2026). Supersedes the wording of [ADR 2](0002-identity.md), not its architecture.

## Context

"An extensible editor shell" says how Gewrit is built. It does not tell a visitor what it is for.

## Decision

- The tagline is "A minimalist, local-first place to write. Everything else is an extension."
- The first reader is a writer who self-hosts. Extension authors come second.
- "Local-first" means that documents stay in the browser, with no account and no server. Offline use is on the [roadmap](../roadmap.md). Server storage is optional.

## Consequences

Text for readers starts with writing. "Shell" stays the technical word for the app frame, in the code and in the guide for extension authors.
