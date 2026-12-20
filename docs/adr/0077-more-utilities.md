# 77. More utilities: password, passphrase, Base64, sort and shuffle

Status: accepted (20-12-2026). Extends ADR 75.

## Context

The Scratchpad project has more tools than the date and the UUID. The menu (ADR 76) lists commands, so the next ones can be reached without a chord.

## Decision

The `utilities` package gets six commands: `InsertPassword`, `InsertPassphrase`, `EncodeBase64`, `DecodeBase64`, `SortLines` and `ShuffleLines`. Each has a `menuItem` and an icon. None has a chord: the command palette will be the keyboard route.

- The commands that change text work on the selection. With only a caret, they work on all of the text. They use `setSelection` and `replaceSelection`, so one undo takes the change back.
- Sort uses `Intl.Collator` with the language of the page and numbers by value. Scratchpad used the plain `Array.sort()`. A newline at the end of the text stays at the end, for sort and shuffle.
- Base64 works on the text as UTF-8 (`btoa()` alone fails on any character above U+00FF). White space is ignored when it decodes. Text that is not Base64, or not UTF-8 text, stays as it is, and a danger notification says so.
- Password, passphrase and shuffle read `crypto.getRandomValues()`, through `randomInt(max)`, which throws away values that would make some numbers more likely. Scratchpad used `Math.random()`, which is not safe for a secret.
- User settings: `utilities.passwordLength` (12) and `utilities.passphraseWords` (6). A value is kept between 1 and 1024. A password uses the 70 characters of Scratchpad. A passphrase uses the 1296 words of the EFF short list, with a space between them. The list loads on first use.

## Consequences

The word list is copied from Scratchpad. EFF published it under a Creative Commons Attribution licence (CC BY 3.0 US according to the sources we found; check eff.org/copyright for the current one). The file names EFF and the licence. Not copied: JSON format, JWT decode and HTML format (not chosen), copy as HTML and write-good (they need the Markdown work of a later phase). A password or a passphrase from `crypto` needs a secure origin, as the UUID does.
