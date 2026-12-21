# 91. Remove the document browser drawer

Status: accepted (21-12-2026)

## Context

The `document-browser` package had a drawer, `gw-document-browser`, that listed the documents with a collection select and a filter. The palette (ADR 83) lists every document of every collection, filters by words (`blog/` narrows to one collection), puts the recent ones first (ADR 84) and opens a document the same way. The drawer was a second list of the same documents.

## Decision

The drawer, its modal token (`DOCUMENT_BROWSER_MODAL`), the command `Gw.Command.Document.Browse` and its key `Mod+Shift+K` are removed. The documents are opened from the palette: `Mod+P`, or the command "Open document". The header item that names the open document opens the same list: a click runs `Gw.Command.Palette.Documents`. Without the `palette` package, that click does nothing.

The terms that only the drawer used are removed, and `doc_browse` is now `doc_open`. The `drawer` layout stays in core.

## Consequences

There is one list of documents. A user cannot pick a collection from a select: they type its name. The palette lists the open document too, as the drawer did. The package keeps its name, `document-browser`: it still has the commands, the modals for Save as and conflicts, the URL, the recent documents and the document source. This amends ADR 88, which named `Mod+Shift+K`.
