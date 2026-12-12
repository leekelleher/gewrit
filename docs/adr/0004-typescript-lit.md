# 4. TypeScript and Lit

Status: accepted (12-12-2026)

## Context

The client is static HTML, CSS and JavaScript. It needs custom elements, scoped styles and reactive rendering without a large framework.

## Decision

Strict TypeScript and Lit 3. Elements use `static properties` and `customElements.define()`, with no decorators, so the code builds with any TypeScript-capable tool and does not depend on decorator semantics. Extensions can be written in TypeScript or in plain JavaScript.

## Consequences

The manifest types give extension authors autocomplete. Lit adds about 5 KB.
