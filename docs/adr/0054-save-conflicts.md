# 54. A save conflict asks the user

Status: accepted (12-12-2026)

## Context

The server answers 412 when a document changed since it was read. The prototype could only say so.

## Decision

A conflict opens a dialog with three choices: Overwrite (`save({ force: true })`), Reload (open the server version, and lose the local changes) and Cancel. Cancel is focused first.

## Consequences

No data is lost without a deliberate choice. The user cannot merge the two versions: they can copy their text out first.
