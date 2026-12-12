# 45. Localization

Status: accepted (12-12-2026)

## Context

ADR 14 plans localization for Phase 4, English only.

## Decision

A `localization` manifest has `meta.culture` and a lazy `localizations` that returns a dictionary: a term is text, or a function that builds text from arguments. `GwLocalizeController(host)` follows the registry, and asks the host to render again when a dictionary arrives. `term(key, ...args)` gives the text, or the key when there is no term. `string(value)` treats a value that starts with `#` as a key, so manifests can use `label: '#gw_bold'`. The culture is `<html lang>`, falling back to `en`. A term from a more specific culture (`da-DK`, then `da`, then `en`) wins, and within one culture the higher weight wins. The core registers its own English terms with weight -100. `<gw-app>` cannot use the controller itself, because a context is not provided to its own host.

## Consequences

A package can override a core term. Until a dictionary loads, text shows its key. The culture does not follow changes of `lang` yet.
