# 135. Text packages

Status: accepted (30-12-2026). Supersedes [ADR 75](0075-utilities-package.md) and [77](0077-more-utilities.md) where they name the `utilities` package, its aliases, settings and labels. Amends [ADR 134](0134-group-type.md).

## Context

`utilities` had no clear purpose: four commands put new text in the document, and four change the text that is there. `gewrit.config.json` loads whole packages, so the default app could not leave out the technical commands.

## Decision

- `text-insert` inserts text: the date and time, a UUID, a password and a passphrase. Its group is `Gw.Group.TextInsert`, "Insert".
- `text-transform` changes text: Base64 encode and decode, sort and shuffle lines. Its group is `Gw.Group.TextTransform`, "Transform". The name is the one that the group has. The default app does not load it, and the build still makes `packages/text-transform.js`.
- The labels say more: "Insert current date and time", "Insert generated UUID (GUID)", "Insert random password" and "Insert random passphrase".
- The aliases are `Gw.Command.TextInsert.*` and `Gw.Command.TextTransform.*`, and the settings are `text-insert.*`.
- Both packages need fair random numbers, so the core exports `randomInt()`.

## Consequences

There is no migration: a saved value of a `utilities.*` setting is lost, and so are the recently used entries of the old commands. A site that wants the text transforms adds one line to its configuration.
