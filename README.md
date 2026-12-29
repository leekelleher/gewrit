# Gewrit

An extensible editor shell. The core is an empty workspace, a command palette and an extension system. It is an editor shell: everything else is an extension, such as plain text, Markdown, utilities, documents and storage.

> **Status: early.** Phase 15 (PHP storage server) is done (version 0.6.0): a Markdown editor that keeps plain text documents and drafts of unsaved text in the browser, shows the front matter of a content type as a form, and runs every command from a palette. The architecture is not yet stable. See the [roadmap](docs/roadmap.md).

## Ideas

- **A static client.** HTML, CSS and JavaScript only. A server is optional and can be written in any language: a back end is a package that registers a `storageProvider`. The built-in one keeps documents in the browser, and another keeps them on a server with [a small HTTP API](packages/storage-http/README.md), such as [the PHP one](apps/storage-php/README.md). Images can go to [a media server](apps/media-php/README.md), with the [`media`](packages/media/README.md) package.
- **Everything is an extension.** Extensions are described by manifests (commands, toolbar items, keybindings, icons, modals, panels, localization). Packages are listed in a static `gewrit.config.json`, and can be hosted anywhere. See [Writing an extension package](docs/extending.md).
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

The icons are from [Lucide](https://lucide.dev) (ISC, with some derived from Feather, MIT). Some text transforms are from [Scratchpad](https://github.com/sesh/scratchpad) (ISC), and the passphrase word list is the EFF's (CC BY 3.0 US). The notices are in [THIRD-PARTY-NOTICES.md](apps/editor/src/public/THIRD-PARTY-NOTICES.md), which the build copies to the site.
