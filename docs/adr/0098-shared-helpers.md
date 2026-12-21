# 98. Helpers for what packages copied

Status: accepted (21-12-2026).

## Context

The built-in packages each had their own copy of the same code: three "an editor is open" checks, two `editorCommand()` functions, an edit that keeps the undo step (`applyEdit` and `writeSlug`), two lists of recent entries with the same ranking, and `lucide()` in four `icons.ts` files.

## Decision

Core exports the behaviour that was copied, and the packages use it:

- `editorCommand(run)`: a command that is enabled while there is an editor.
- `applyEdit(editor, edit)`: replace a range as one undo step, and set the selection (given, or the old one moved by the edit).
- `recentList(key, limit, isEntry, same?)` and `rankByRecent(items, recent, matches)`. The keys and the limits do not change: `gewrit:recent-commands` keeps 5, `gewrit:recent-documents` keeps 10.
- `lucide(body)`, which core already had. The packages keep only their own Lucide notice.

The `command()` and `keybinding()` mappers stay in each package. They differ by what they map, and they are sugar.

## Consequences

A package author gets the same helpers as the built-in packages. `docs/extending.md` lists them.
