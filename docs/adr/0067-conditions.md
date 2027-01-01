# 67. Extensions can have conditions

Status: accepted (18-12-2026). Supersedes ADR 35. ADR 96 adds commands, palette sources and entry points. The context is now `GwHostContext` (ADR 97). ADR 143 removes the edit mode.

## Context

ADR 35 deferred conditions. The only condition was `keybinding.meta.scope: 'editor'` (ADR 48), a special case in the keybinding controller. Toolbar items could not depend on anything, such as a setting.

## Decision

A manifest may have `conditions: [{ alias: 'Gw.Condition.X', ...config }]`. All of them must be true. The fields next to `alias` are the settings of that condition. A new manifest type `condition` has `api: () => import(…)`. The default export of the module is `(ctx) => Observable<boolean>`. `ctx` is the command context (`host`, `consume()`) plus `config`, the entry.

Two consumers read `conditions`: `<gw-extension-slot>` leaves out a manifest whose conditions are false, and `GwKeybindingsController` skips such a binding. `observeActive(registry, type, ctx)` does this for both. Commands keep `isEnabled()` (ADR 37). Other types ignore the field.

A condition is false while its module loads, when no condition has the alias, and when its module or factory throws. An unknown alias gives one warning, a failure gives an error log. A condition that registers later takes effect then.

Core registers two conditions: `Gw.Condition.EditorFocused` (the focus is inside the active editor, and the editor is in edit mode) and `Gw.Condition.Setting` (`{ key, value }`: the setting has the value).

`GwEditorApi.isEditing()` becomes the observable `editing`, because a condition must follow it (this amends ADR 49).

## Consequences

An extension can depend on any state that a package can observe. A slot re-renders when a condition changes. A condition that loads late makes a conditional keybinding miss the first key press after boot. The registry does not filter by conditions: it has no DOM context.
