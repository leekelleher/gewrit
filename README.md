# Gewrit

An extensible editor shell. The core is an empty toolbar and an extension system. Everything else is an extension: the text editor, Markdown, utilities and storage.

> **Status: early.** Phase 5 (the built-in extensions) is done: a Markdown editor that opens and saves documents on a server (or in the browser) with the feature set of the first prototype. The architecture is not yet stable. See the [roadmap](docs/roadmap.md).

## Ideas

- **A static client.** HTML, CSS and JavaScript only. The server is optional and can be written in any language. The HTTP contract is [`openapi.yaml`](src/api/openapi.yaml).
- **Everything is an extension.** Extensions are described by manifests (commands, toolbar items, keybindings, icons, modals, panels, localization). Packages are listed in a static `gewrit.config.json`, and can be hosted anywhere. See [Writing an extension package](docs/extending.md).
- **Minimal UI.** A full-window editor with a small toolbar at the top right, in the style of [Scratchpad](https://github.com/sesh/scratchpad).

Design decisions are in [`docs/adr/`](docs/adr/).

## Development

Requires Node 26 (see `.nvmrc`).

```sh
npm install
npx playwright install chromium   # once, for the tests

npm run dev          # Vite, with the mock API (MSW)
npm test             # unit tests (Vitest browser mode, plus Node for the mocks)
npm run test:coverage # the same, with the 100% coverage gate on src/core and src/packages
npm run test:e2e     # end-to-end tests against the built app
npm run lint
npm run typecheck
npm run build
```

## Licence

[MIT](LICENSE)
