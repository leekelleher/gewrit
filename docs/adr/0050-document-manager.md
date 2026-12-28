# 50. The core document manager

Status: accepted (12-12-2026). ADR 107 moves it to the documents package. ADR 109 adds drafts, and drops the question before unsaved changes are replaced. ADR 113 makes it hold the text.

## Context

The document browser, the New and Save commands, the title and later the front matter editor all need to know which document is open and whether it has unsaved changes. Packages can only share code through `@gewrit/core`, and cannot run code at load (ADR 34).

## Decision

`GwDocumentManager` and `GW_DOCUMENT_CONTEXT` are provided by `<gw-app>`. The state is `{ collection?, id?, version?, baseline }`. A document is dirty when the editor text differs from the baseline. Methods: `collections()`, `list()`, `open()`, `newDocument()` and `save({ id?, collection?, force? })`. It uses the storage provider of ADR 51. While the app is connected, it keeps `document.title` current (a `●` marks unsaved changes) and asks the browser to confirm before the page closes with unsaved changes. It has no UI and asks the user nothing: commands do that.

## Consequences

One typed instance, covered by tests. A save that fails leaves the state alone, so the user can try again. A save that finishes after the user opened another document does not change the state. The URL hash (`#collection/id`) and a visible document name in the header are deferred (see the roadmap). The page title is the interim.
