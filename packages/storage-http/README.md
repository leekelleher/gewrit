# storage-http

Keeps Gewrit's documents on a server, over the HTTP API below ([ADR 125](../../docs/adr/0125-a-documented-http-api.md)). [`apps/storage-php`](../../apps/storage-php/README.md) is a server that follows it.

## Use

In `gewrit.config.json`, list `packages/storage-http.js` instead of `packages/storage-local.js`. The site setting `storage-http.url` is the URL of the server, relative to the page. The default is `api/`. It must be on the origin of the page.

Unsaved text is kept in the browser as plain text, also after the login has ended. On a shared computer, save or discard it, or clear the data of the site, before you leave.

## API

`api/` below stands for that URL. Parameters are in the query string, and bodies are JSON.

| Request                                                      | Answer                                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `GET api/`                                                   | The collections: `[{ "id": "blog", "label": "Blog" }]`                            |
| `GET api/?collection=blog`                                   | The documents, newest first: `[{ "id": "a", "title": "A" }]`. `title` is optional |
| `GET api/?collection=blog&id=a`                              | `{ "id": "a", "text": "…", "version": "1" }`                                      |
| `PUT api/?collection=blog&id=a` with `{ "text" }`            | Creates the document: `{ "version" }`, or `exists`                                |
| `PUT api/?collection=blog&id=a` with `{ "text", "version" }` | Saves it: `{ "version" }`, or `conflict` or `not-found`                           |
| `DELETE api/?collection=blog&id=a&version=1`                 | `204` with no body, or `conflict` or `not-found`                                  |

A successful answer is `200`, apart from the `204`.

### Errors

An error has the status below and the body `{ "kind": "…", "message": "…" }`. The editor shows the message.

| Status                        | `kind`      | When                                         |
| ----------------------------- | ----------- | -------------------------------------------- |
| 400 or 405                    | `invalid`   | The request makes no sense, such as a bad id |
| 404                           | `not-found` | No such collection or document               |
| 409                           | `exists`    | The id of a new document is taken            |
| 412                           | `conflict`  | The version is not the current one           |
| any other, such as 403 or 500 | `failed`    | Anything else                                |

An answer that is not JSON, such as an error page or a login page, is shown as `failed`.

### Ids, versions and text

- A collection id and a document id use letters, digits, dot, underscore and hyphen, and start with a letter or digit. Check them before they reach a file system or a database.
- A version is any text of the server's choice. It must change when the document changes, and every read, create and save answers with one. The version `*` in a save or a delete skips the check.
- Text is UTF-8. Send line ends as LF, or a document shows as changed when it is opened.

## What the server must do

- **Check the login.** The client has none of its own. The browser sends the cookies and the HTTP login that it has for the page.
- **Be on the origin of the page,** and send no CORS headers.
- **Change nothing on a `GET`,** and accept writes only as `PUT` and `DELETE`. A page of another origin cannot send those without CORS permission, so it cannot forge a write with the user's login.
- **Do not let answers be cached.**
