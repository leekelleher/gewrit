# Gewrit

A minimalist, local-first place to write. Everything else is an extension.

The core is an empty workspace, a command palette and an extension system. Plain text, Markdown, text tools, documents and storage are all extensions.

> **Status: early.** Gewrit works, but the architecture is not yet stable, and the API can change before 1.0. See the [roadmap](docs/roadmap.md) and the [changelog](CHANGELOG.md).

## Ideas

- **A static client.** HTML, CSS and JavaScript only. A server is optional and can be written in any language: a back end is a package that registers a `storageProvider`. The built-in one keeps documents in the browser, and another keeps them on a server with [a small HTTP API](packages/storage-http/README.md), such as [the PHP one](apps/storage-php/README.md). Images can go to [a media server](apps/media-php/README.md), with the [`media`](packages/media/README.md) package.
- **Everything else is an extension.** Extensions are described by manifests (commands, toolbar items, keybindings, icons, modals, panels, localization). Packages are listed in a static `gewrit.config.json`, and can be hosted anywhere. See [Writing an extension package](docs/extending.md).
- **Minimal UI.** A full-window editor with a small toolbar at the top right, and a command palette, in the style of [Scratchpad](https://github.com/sesh/scratchpad).

The editor is in `apps/editor`, the core and the built-in extensions are npm workspaces in `packages/`, and `examples/` holds example extensions. Design decisions are in [`docs/adr/`](docs/adr/).

## Development

Requires Node 26 (see `.nvmrc`). The end-to-end tests also need PHP 8.6 on the path.

```sh
npm install
npx playwright install chromium   # once, for the tests

npm run dev          # Vite
npm test             # unit tests (Vitest browser mode)
npm run test:coverage # the same, with the 100% coverage gate on packages/*/src
npm run test:e2e     # end-to-end tests against the built app
npm run lint
npm run typecheck
npm run build
```

## Licence

[MIT](LICENSE)

### Third-party notices

The icons are from [Lucide](https://lucide.dev) (ISC, with some derived from Feather, MIT). Some text transforms are from [Scratchpad](https://github.com/sesh/scratchpad) (ISC), and the passphrase word list is the EFF's (CC BY 4.0). The notices are in [THIRD-PARTY-NOTICES.md](apps/editor/src/public/THIRD-PARTY-NOTICES.md), which the build copies to the site.
