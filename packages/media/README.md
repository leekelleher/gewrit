# media

The images of a site: a panel to browse, upload and insert them, and paste and drop into the text. It needs a server with the HTTP API below. [`apps/media-php`](../../apps/media-php/README.md) is one ([ADR 126](../../docs/adr/0126-media-server.md), [127](../../docs/adr/0127-images-in-the-text.md)).

After an image insert, the footer asks for the alt text.

## Use

In `gewrit.config.json`, add `packages/media.js`. The site setting `media.url` is the URL of the server, relative to the page. The default is `media/`. It must be on the origin of the page.

- "Media library" in the command palette, or `Ctrl+K I`, opens and closes the panel.
- A click on an image puts it at the caret: `![](url)`, with the selected text as alt text. In the front matter, it puts the URL only. From inside an image, such as its alt text, the new one goes on the line after it.
- An image that is pasted or dropped on the text is uploaded, and then inserted the same way.
- A JPG is drawn again before the upload, at most 2000 px on the long side. That also removes where it was taken. Other images go up as they are, with what they hold.

In a form, an image that goes into a one-line field is inserted as Markdown too.

## API

`media/` below stands for that URL.

| Request                                                               | Answer                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| `GET media/`                                                          | The images, newest first: `[{ "name", "url", "size" }]` |
| `PUT media/?name=My Photo.jpg` with `{ "data" }`, the bytes as base64 | Stores a new image: `{ "name", "url" }`                 |
| `DELETE media/?name=my-photo.jpg`                                     | `204` with no body, or `not-found`                      |

The server picks the name of an upload, and never replaces an image. A successful answer is `200`, apart from the `204`.

An error has a status of 400 or more and the body `{ "kind": "…", "message": "…" }`, with the kinds of [`storage-http`](../storage-http/README.md#errors). The editor shows the message. `413` is a file that is too large, and `415` one that is not an image.

The server must do what [a storage server must do](../storage-http/README.md#what-the-server-must-do): check the login, be on the origin of the page, change nothing on a `GET`, and accept writes only as `PUT` and `DELETE`.
