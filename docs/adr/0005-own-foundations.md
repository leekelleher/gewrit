# 5. Own foundations, inspired by the Umbraco backoffice

Status: accepted (12-12-2026)

## Context

The Umbraco backoffice client has good patterns: an extension registry with manifests, conditions and kinds, a controller host, context tokens and localization. Its libraries depend on `@umbraco-cms/backoffice/external/*` (Lit and RxJS) and use Umbraco naming. The previous attempt felt too close to the backoffice.

## Decision

Gewrit writes small versions of these ideas itself. It does not depend on `@umbraco-cms/backoffice` and copies none of its code.

## Consequences

More up-front work. Gewrit owns its API and does not follow Umbraco release cycles or naming.
