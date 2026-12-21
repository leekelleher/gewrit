# 92. Rename document-browser to documents

Status: accepted (21-12-2026)

## Context

The package had a drawer for browsing documents. ADR 91 removed it, and the package keeps the commands New and Save, the modals for Save as and conflicts, the header name, the URL, the recent documents and the palette sources. "Browser" no longer says what it is, and it can be mistaken for the web browser.

## Decision

The package folder is `src/packages/documents/`, its build entry is `packages/documents.js`, and its name is "Documents". The aliases (`Gw.Command.Document.*`, `Gw.PaletteSource.Documents*`, and the others) do not change. Older ADRs keep the old name, as they describe what was decided then.

## Consequences

A site config that lists `packages/document-browser.js` must list `packages/documents.js` instead: the old file is not built. There is no release yet, so there is no alias for it.
