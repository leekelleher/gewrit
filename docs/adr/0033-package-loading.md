# 33. Package loading

Status: accepted (12-12-2026)

## Context

ADR 7 says that the app loads packages from `gewrit.config.json`. It does not say how, or what a failure does.

## Decision

`loadPackages(registry, urls)` imports all URLs at the same time and registers the extensions in config order. A relative URL is relative to the page. A package that fails to import, has no `name` or `extensions`, or has a manifest that the registry rejects (for example, a duplicate alias) is logged with `console.error` and skipped. A package registers completely or not at all. `src/index.ts` sets `app.config` after the packages have loaded, so `config` also says that boot is done.

## Consequences

One bad URL cannot break the app. The cost is that a failure is only visible in the console. A later package cannot rely on an earlier one, because the imports run at the same time.
