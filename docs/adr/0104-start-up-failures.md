# 104. Start-up failures show on the page

Status: accepted (21-12-2026)

## Context

A broken `gewrit.config.json` left an empty shell, and a package that did not load was only missing. Only the browser console said why. A failed entry point already showed a notification (ADR 60).

## Decision

A package that fails to import, has the wrong shape or has a bad manifest shows one notification with its name, or else its URL. The others load. When the app cannot boot, a message takes the place of the editor. The details stay in the console.

## Consequences

The person who sees the page knows that something is missing. A visitor also sees the URL of a failed package.
