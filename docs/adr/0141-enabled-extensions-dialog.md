# 141. An enabled extensions dialog

Status: accepted (01-01-2027).

## Context

Nothing shows which extensions are in use. The registry could not list all manifests, and did not know where they came from.

## Decision

- A built-in package, `insights`, shows a read-only modal with every registered extension: name, type and alias, by package. The core is last. It is in the default config, and opens from the palette. It has no keybinding.
- The registry has `all()` and `packageOf()`. The package loader gives the package name to `register()`. What an entry point registers has the package of the entry point. An entry point cannot name another package.
- "Enabled" means registered. `conditions` are not evaluated: the dialog has the focus, so the editor conditions would be false.
- The manifests are not changed: they belong to their authors.

## Consequences

A site can leave the package out. A package that failed to load is not listed: the app shows a notification for it.
