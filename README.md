# Gewrit

A minimalist, local-first place to write. Everything else is an extension.

<picture>
	<source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-dark.png">
	<img src="docs/images/screenshot-light.png" alt="Gewrit with a document open, and the command palette over it">
</picture>

**[Try the demo](https://leekelleher.github.io/gewrit/)**. Your text stays in your browser.

## What it is

- **Minimalist.** A full-window editor, a small toolbar and a command palette, in the style of [Scratchpad](https://github.com/sesh/scratchpad).
- **Local-first.** Documents stay in your browser, with no account and no server. Gewrit does not yet work offline: that is on the [roadmap](docs/roadmap.md).
- **For writing.** Plain text and Markdown, with forms for documents that have fields, such as a blog post.

![Writing a list, opening a document, filling in a movie review and turning on dark mode](docs/images/tour.webp)

## Install

Gewrit is HTML, CSS and JavaScript only, so any web server can host it. You do not need to build it.

1. Download `gewrit-<version>.zip` from the [latest release](https://github.com/leekelleher/gewrit/releases/latest) and unzip it.
2. Copy its `gewrit/` folder to your site.
3. Open that URL.

The [user guide](docs/using.md) covers shortcuts, documents, content types and your data.

## Everything else is an extension

The core is an empty workspace, a command palette and an extension system. Plain text, Markdown, documents, forms, dark mode and storage are all extensions, listed in a static `gewrit.config.json`. You can remove them, or add your own from any URL, without a build step. See [Writing an extension package](docs/extending.md).

## Optional servers

A server is optional, and can be written in any language. Two small PHP servers come with Gewrit:

- [Storage server](apps/storage-php/README.md): keeps documents as text files on your server ([its HTTP API](packages/storage-http/README.md)).
- [Media server](apps/media-php/README.md): keeps images, with the [`media`](packages/media/README.md) package.

Gewrit has [no built-in authentication](docs/using.md#login): your web server does the login.

## Accessibility

Gewrit aims for ATAG 2.0 level AA, and does not meet it yet. [Accessibility](.github/ACCESSIBILITY.md) says what is in place, what is missing and what was tested.

## Status

A public preview. Gewrit works, but the architecture is not yet stable, and the API can change before 1.0. See the [roadmap](docs/roadmap.md) and the [changelog](CHANGELOG.md). [Issues are welcome](.github/CONTRIBUTING.md), and security problems go [in private](.github/SECURITY.md).

## Inspiration

Gewrit began with two small tools that I admire: [Minimalist Web Notepad](https://github.com/pereorga/minimalist-web-notepad) and [Scratchpad](https://github.com/sesh/scratchpad).

The extension system owes its ideas to the backoffice of [Umbraco CMS](https://github.com/umbraco/Umbraco-CMS): a registry, manifests and conditions. The code is Gewrit's own.

I work at Umbraco, and Gewrit is a personal project, made in my own time. The two do different jobs. Gewrit is a place to write text. For a website with content, editors and workflows, use Umbraco.

## Development

The editor is in `apps/editor`, the core and the built-in extensions are npm workspaces in `packages/`, and `examples/` holds example extensions. Design decisions are in [`docs/adr/`](docs/adr/).

Requires Node 26 (see `.nvmrc`).

```sh
npm install
npm run dev
```

The other scripts are in [`package.json`](package.json).

## Licence

[MIT](LICENSE)

### Third-party notices

The icons are from [Lucide](https://lucide.dev) (ISC, with some derived from Feather, MIT). Some text transforms are from [Scratchpad](https://github.com/sesh/scratchpad) (ISC), and the passphrase word list is the EFF's (CC BY 4.0). The notices are in [THIRD-PARTY-NOTICES.md](apps/editor/src/public/THIRD-PARTY-NOTICES.md), which the build copies to the site.
