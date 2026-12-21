# 37. Commands

Status: accepted (12-12-2026). ADR 81 gives a command a label and an icon.

## Context

ADR 8 makes commands a core type with `execute` and `isEnabled`.

## Decision

A `command` manifest has a lazy `api: () => Promise<{ default: GwCommandApi }>`. The API is a plain object: `execute(ctx)` and an optional `isEnabled(ctx)` that returns an `Observable<boolean>`. `ctx` is `{ host, consume(context) }`: `host` is the element that invoked the command, and `consume` reads a context from it (`consumeOnce`, which is synchronous and throws when nothing provides the context). `GwCommandsManager` runs commands by alias, and `<gw-app>` provides it as `GW_COMMANDS_CONTEXT`. `execute()` never throws: an unknown command, a failed load, a disabled command or a throwing command gives `false` and a log. An API loads once. A failed load is tried again next time. `isEnabled()` follows the command, starts as `true`, and is `false` for an unknown command.

## Consequences

Commands are data until they run. Because `isEnabled` is part of the API, a toolbar button loads the API of its command when it appears.
