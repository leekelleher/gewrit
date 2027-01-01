# 145. Colour contrast

Status: accepted (01-01-2027). Amends [ADR 99](0099-colour-tokens-for-accents.md).

## Context

`--gw-border` draws the borders of fields, the focus ring and the active row of the palette. It was 2.2 to 2.8:1. The accents, used as text, were 2.6 to 4.3:1.

## Decision

- The tokens keep their names. `--gw-border` is a Solarized grey with 3:1 or more, and each accent has a light and a dark value with 4.5:1 or more, on `--gw-bg` and `--gw-surface`. A test checks this.

## Consequences

The accents are no longer exact Solarized, and the lines of the app look stronger. An extension that uses the tokens needs no change.
