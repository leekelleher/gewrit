# Roadmap

Where Gewrit is going. The architecture is not yet stable, and the API can change before 1.0. Each item gets its own planning session when it starts.

What is done is in the [changelog](../CHANGELOG.md), and decisions are recorded in [`docs/adr/`](adr/).

## Now

Work in progress.

Nothing is planned yet.

## Next

Planning has started.

Nothing is planned yet.

## Later

To assess, in no order.

- **Fewer concepts.** `headerItem` and the header row, `conditions` next to `isEnabled`, and two ways to evaluate a condition.
- **The size of the documentation.**
- **Settings screen.** It renders the `setting` manifests.
- **Screen reader pass.** Check the `gw-command-palette` element and the footer by hand with NVDA or Narrator. The keys, the count and an axe check are done ([ADR 101](adr/0101-palette-accessibility.md), [102](adr/0102-status-in-the-footer.md)).
- **Backup and import.** All documents in the browser, from the palette.
- **Offline use and install.** A service worker, a web app manifest and `navigator.storage.persist()`.
- **CodeMirror editor engine.** A spike: CodeMirror 6 with Markdown highlighting, behind the editor engine contract.
- **Markdown preview.** It can use a panel ([ADR 128](adr/0128-panels-return.md)).
- **SQL store for the PHP server.** SQLite or MySQL/MariaDB, behind a store interface.
- **Copies.** After a save or delete on the main storage provider, the document manager repeats it on the others, one way. A failed copy shows a message and does not block.
- **Login in the app.** If the plain prompt of HTTP Basic is not enough.
- **Repeated groups of fields** in a content type.
- **Form for the blog posts of leekelleher.com.** Its `pagenode.php` does not read real YAML: it keeps quotes, reads tags only as `a, b`, and 16 posts are not valid YAML.
- **Media property editor,** for the image of a content type. It would come with the form for the blog posts.
- **Separate repositories for the PHP apps.**
- **Naming of `headerItem` and `toolbarItem`.** Should they be `headerApps`, as in Umbraco?
- **Grouping of extensions,** for `headerItem`, `footerItem`, `toolbarItem` and `command`. For commands it keeps similar ones together, such as Markdown formatting.
- **Debug mode.** A toggle that shows the extension slots, to demonstrate where each extension type sits in the layout of the app and workspace.
- **Kitchen sink example.** It shows the extension points (modal, panel, command palette and so on) and would be the GitHub Pages demo.
- **Browser data per install.** Two Gewrit folders on one origin share the drafts, the recent documents, the settings and the documents of `storage-local`: put the folder in their names. It needs a choice about the data that is there now.
- **Clear local data.** A command that removes what the browser holds. Drafts of server documents stay there as plain text, for the next user of a shared computer.
- **Image metadata.** A PNG, WebP or AVIF is uploaded with what it holds, which can be where it was taken. Remove it without losing animation, or warn before the upload.
