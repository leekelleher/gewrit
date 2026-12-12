# 3. A separate repository, local first

Status: accepted (12-12-2026)

## Context

Gewrit is a general tool and must not live inside the leekelleher.com repository. `wip-gewrit` is not a git repository and has no extension system.

## Decision

Gewrit lives in its own repository at `C:\VCS\OSS\gewrit`. `wip-gewrit` stays untouched as a reference. There is no GitHub remote until the owner creates one.

## Consequences

Nothing is published and CI only runs once the repository is pushed.
