# 30. Coverage gate

Status: superseded (12-12-2026). ADR 58 extends the gate to the built-in packages.

## Context

The exit criterion of Phase 3 says the primitives have full unit-test coverage. A claim that nobody checks drifts.

## Decision

`@vitest/coverage-v8` measures `src/core/**`. `npm run test:coverage` fails below 100% for lines, branches, functions and statements. The barrel files (`index.ts`), tests and `test-utils.ts` are excluded. CI runs it instead of `npm test`.

## Consequences

New core code needs tests before it can merge. A line that cannot be tested needs a reason, or it should not be in the core.
