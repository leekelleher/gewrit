# 124. The web server does the login

Status: accepted (28-12-2026)

## Context

The storage server writes files on a public host. A login in PHP needs sessions, protection against forged requests and limits on guessing.

## Decision

- Apache asks with HTTP Basic for the whole Gewrit folder, over HTTPS. PHP has no login code.
- PHP answers only when the web server set `AUTH_TYPE` and `REMOTE_USER`. `PHP_AUTH_USER` does not count: it is what the browser sent.
- Without a login, only PHP's own development server answers, to a loopback address with a loopback `Host`.

## Consequences

The media library (roadmap Phase 16, later 17) gets the same login for free. There is no log out, and nginx is not supported.
