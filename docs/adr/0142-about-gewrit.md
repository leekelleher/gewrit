# 142. About Gewrit

Status: accepted (01-01-2027). Supersedes the package, the dialog and the label of [ADR 141](0141-enabled-extensions-dialog.md), not the registry methods.

## Context

A list of every extension is long, and the app had no place for its version, links and licences.

## Decision

- The `insights` package is now `colophon`, and its command is "About Gewrit".
- The dialog shows the version, the tagline and links to GitHub: the repository, and the changelog, the licence and the third-party notices at the tag of the version.
- Below them, each package is a closed `<details>` with one `name`, so one is open at a time. The list has a fixed height, so the dialog does not move.
- The version is the one of the root `package.json`, set by the build.

## Consequences

The links of a version work once its tag is pushed. A site that leaves the package out has no "About" and no link to the notices, but its build still has `THIRD-PARTY-NOTICES.md`.
