# 123. A PHP storage server for text files

Status: accepted (28-12-2026). Amended by ADR 125.

## Context

Gewrit keeps documents in the browser only. To write on leekelleher.com it must edit the Markdown files of the site, on the author's computer and on the live host. The roadmap also named a SQLite store and copies from a main store to others. The site needs neither.

## Decision

- `apps/storage-php` is one PHP file and a `config.php`, for text files in folders. It needs no Composer, rewrite rule or build. The site owner copies it next to the editor.
- There is no store interface until there is a second store.
- The `storage-php` package is its only client, with a weight of 10. The HTTP API is private to the two: it is not a contract for other servers, so ADR 78 stands.
- The URL is the site setting `storage-php.url`, default `api/`. It must be on the origin of the page. The server sends no CORS headers.
- The version of a document is a SHA-256 hash of its bytes. A modification time misses two changes in one second.
- Line ends go out as LF. A file with CRLF keeps it.
- Delete removes the file.

## Consequences

SQLite, copies and subfolders are not there. The end-to-end tests run `index.php` with PHP's own server, so they need PHP.
