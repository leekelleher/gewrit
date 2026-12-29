# 126. A media server of its own

Status: accepted (29-12-2026)

## Context

A site with Gewrit still gets its images by SFTP. The upload of files to a public web root is a risk of its own, and the storage API of ADR 125 is about text documents.

## Decision

- `apps/media-php` is a separate app: one `index.php` and a `config.php` with one flat folder and its URL. It uses PHP's own functions, and the login of the web server (ADR 124). `bulletproof` was not taken: its last commit is from May 2024.
- Its API is `GET`, `PUT` and `DELETE`, described in `packages/media/README.md`. The `media` package calls it itself: there is no provider contract until a second back end needs one.
- Only JPG, PNG, GIF, WebP and AVIF, up to 10 MB. The content decides the type and the extension. No SVG, which can hold scripts.
- An upload is JSON with the bytes as base64. The firewall (ModSecurity) of the host of leekelleher.com answers 418 to a `PUT` of `image/jpeg` or `application/octet-stream`, and lets JSON through.
- The server picks the name, from the one that it is given, and never replaces a file.

## Consequences

A site can use the media server without the storage server, and the other way round. The login check and the error answers exist in both, and change together.
