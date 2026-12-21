# 85. Palette command order and recent commands

Status: accepted (21-12-2026). ADR 86 shows the recent commands as a group of their own.

## Context

ADR 83 put the commands in order of their label. That split pairs that belong together: Decode from Base64 came before Encode to Base64. A package already orders its commands, by weight and then by registration order (ADR 27).

## Decision

The commands source no longer sorts. Its rows keep the order of the manifests, highest weight first, so the groups that a package makes stay together. The commands that were chosen in the palette come first, newest first. The list holds five aliases, in `localStorage` under `gewrit:recent-commands`. A command goes into it only when it ran. What cannot be read is dropped, and an alias that is not registered any more is ignored.

`meta.sorted` of ADR 83 stays for other sources. The built-in sources do not use it.

## Consequences

A package orders its commands with `weight`. Recent commands show first whatever the query is. A command that a key or a button ran is not recent: only the palette records. The list is per browser, as ADR 84.
