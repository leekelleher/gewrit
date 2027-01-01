# 99. Colour tokens for the accents

Status: accepted (21-12-2026). Amends ADR 56. ADR 145 changes the values.

## Context

The shell had tokens for its base colours (`--gw-bg`, `--gw-fg`, `--gw-surface`, `--gw-border`). The accent colours were hex values in four places: the confirm modal, the notification, the palette (its error text) and the documents package (its error text).

## Decision

The app defines three more tokens beside the others: `--gw-positive`, `--gw-warning` and `--gw-danger`. They are the Solarized green, yellow and red. These read well on both the light and the dark background, so each has one value. Every element that used an accent hex uses a token. Input and button styles stay in their elements.

## Consequences

A theme extension can change an accent in one place, like the base colours. `docs/extending.md` lists the tokens.
