# 20. Controller host

Status: accepted (12-12-2026)

## Context

Elements need a place to attach behaviour that follows their lifecycle (subscribe on connect, clean up on disconnect).

## Decision

The controller host is Lit's own: `ReactiveController` and `ReactiveControllerHost`. Gewrit adds no host type, no mixin and no base class. Gewrit controllers are plain Lit controllers.

## Consequences

Only Lit elements can host controllers. Code that is not an element (for example, a command class) cleans up in its own way. Extension authors learn one controller model, which is documented by Lit.
