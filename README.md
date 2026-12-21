# Gewrit

An extensible editor shell. The core is an empty toolbar, a command palette and an extension system. Everything else is an extension: the text editor, Markdown, utilities and storage.

> **Status: early.** Phase 11 (the command palette) is done, and a consistency pass followed it (version 0.3.0): a Markdown editor that opens and saves documents on a server (or in the browser), and runs every command from a palette. The architecture is not yet stable, and the later phases are paused. See the [roadmap](docs/roadmap.md).

## Ideas

- **A static client.** HTML, CSS and JavaScript only. The server is optional and can be written in any language: a back end is a package that registers a `storageProvider`. Without one, documents stay in the browser.
- **Everything is an extension.** Extensions are described by manifests (commands, toolbar items, keybindings, icons, modals, localization). Packages are listed in a static `gewrit.config.json`, and can be hosted anywhere. See [Writing an extension package](docs/extending.md).
- **Minimal UI.** A full-window editor with a small toolbar at the top right, and a command palette, in the style of [Scratchpad](https://github.com/sesh/scratchpad).

Design decisions are in [`docs/adr/`](docs/adr/).

## Development

Requires Node 26 (see `.nvmrc`).

```sh
npm install
npx playwright install chromium   # once, for the tests

npm run dev          # Vite
npm test             # unit tests (Vitest browser mode)
npm run test:coverage # the same, with the 100% coverage gate on src/core and src/packages
npm run test:e2e     # end-to-end tests against the built app
npm run lint
npm run typecheck
npm run build
```

## Licence

[MIT](LICENSE)

### Third-party notices

The icons are from [Lucide](https://lucide.dev) (ISC, with some derived from Feather, MIT). Some text transforms are from [Scratchpad](https://github.com/sesh/scratchpad) (ISC), and the passphrase word list is the EFF's (CC BY 3.0 US). The notices are in [THIRD-PARTY-NOTICES.md](src/public/THIRD-PARTY-NOTICES.md), which the build copies to the site.
