# 18. Licence and tooling defaults

Status: accepted (12-12-2026)

## Context

The repository needs one set of defaults from the first commit.

## Decision

MIT licence. npm. Node 26 (`.nvmrc`). ESLint flat config and Prettier with tabs and single quotes. GitHub Actions runs lint, typecheck, unit tests, build and the end-to-end test.

## Consequences

Familiar tools. The ESLint and Prettier setup matches the Umbraco client conventions.
