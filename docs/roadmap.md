# Roadmap

Where Gewrit is going. The architecture is not yet stable, and the API can change before 1.0. Each item gets its own planning session when it starts.

What is done is in the [changelog](../CHANGELOG.md), and decisions are recorded in [`docs/adr/`](adr/).

## Now

Work in progress.

Nothing is in progress.

## Next

- **Discard changes in the footer.** A button next to the document name, there only while the document has unsaved changes. It runs the command that exists. The toolbar keeps its one button ([ADR 88](adr/0088-palette-is-the-entry-point.md)).
- **Save as.** A command that saves the open text as another document, and opens it. It asks for a collection and a filename, in the dialog of a first save. Unsaved changes move to the copy, and the original keeps its saved text. Only for a saved document.
- **Rename.** A command that changes the filename of a saved document, in the same collection. The document manager creates the new document, then deletes the old one, so storage providers and servers do not change. Unsaved changes stay unsaved, under the new filename. If the delete fails, both documents exist, and a message says so.
- **Neutral default colours.** The colour tokens in the core become neutral, web-safe colours. The Solarized colours move to the page of the editor app (`index.html`), which shows that a page can set the tokens. Both sets keep the contrast of [ADR 145](adr/0145-colour-contrast.md).

## Later

To assess, in no order.

- **The size of the documentation.**
- **Settings screen.** It renders the `setting` manifests.
- **Screen reader pass.** Check the `gw-command-palette` element, the footer, the dialogs, the forms and the accessibility check by hand with NVDA or Narrator. The keys, the count and an axe check are done ([ADR 101](adr/0101-palette-accessibility.md), [102](adr/0102-status-in-the-footer.md)).
- **Backup and import.** All documents in the browser, from the palette.
- **Offline use and install.** A service worker, a web app manifest and `navigator.storage.persist()`.
- **CodeMirror editor engine.** A spike: CodeMirror 6 with Markdown highlighting, behind the editor engine contract. It needs its own text search: it does not keep all lines of a long document in the page, so the search of the browser misses some (ATAG 2.0 A.3.5.1).
- **Markdown preview.** It can use a panel ([ADR 128](adr/0128-panels-return.md)).
- **SQL store for the PHP server.** SQLite or MySQL/MariaDB, behind a store interface.
- **Copies.** After a save or delete on the main storage provider, the document manager repeats it on the others, one way. A failed copy shows a message and does not block.
- **Login in the app.** A sign-in page and a log out, for server storage. Today the web server asks for the password with HTTP Basic ([ADR 124](adr/0124-the-web-server-does-the-login.md)), which has no log out.
- **Repeated groups of fields** in a content type.
- **Media property editor,** for the image of a content type.
- **Separate repositories for the PHP apps.**
- **Debug mode.** A toggle that shows the extension slots, to demonstrate where each extension type sits in the layout of the app and workspace.
- **Kitchen sink example.** It shows the extension points (modal, panel, command palette and so on).
- **Browser data per install.** Two Gewrit folders on one origin share the drafts, the recent documents, the settings and the documents of `storage-local`: put the folder in their names. It needs a choice about the data that is there now.
- **Clear local data.** A command that removes what the browser holds. Drafts of server documents stay there as plain text, for the next user of a shared computer.
- **Image metadata.** A PNG, WebP or AVIF is uploaded with what it holds, which can be where it was taken. Remove it without losing animation, or warn before the upload.
- **Solarized theme as a package.** The Solarized colours move from the page of the editor app to a package, as an example of how to make a theme. Other themes can follow.
