# Using Gewrit

On macOS, use Cmd where this page says Ctrl.

## Install

Download `gewrit-<version>.zip` from the [latest release](https://github.com/leekelleher/gewrit/releases/latest), unzip it, and copy its `gewrit/` folder to your site. Any web server can host it. Opening `index.html` as a file does not work.

To try it on your own computer first, with PHP:

```sh
php -S 127.0.0.1:8000 -t path/to/gewrit
```

Then open `http://127.0.0.1:8000`.

To update, copy the new `gewrit/` folder over the old one, but keep your `gewrit.config.json`.

## The command palette

Ctrl+Shift+P (or F1) lists every command that you can run now. Type a few letters and press Enter. The commands that you used last come first.

Ctrl+O lists your documents instead.

## Shortcuts

Ctrl+K Ctrl+S lists all shortcuts. The ones you will use most:

| Shortcut      | What it does                 |
| ------------- | ---------------------------- |
| Ctrl+Shift+P  | Every command                |
| Ctrl+O        | Open a document              |
| Ctrl+S        | Save                         |
| Ctrl+B        | Bold                         |
| Ctrl+I        | Italic                       |
| Ctrl+E        | Code                         |
| Ctrl+K L      | Insert a link                |
| Ctrl+K H      | Heading: level 2, 3, 4, none |
| Ctrl+K 8      | Unordered list               |
| Ctrl+K 7      | Ordered list                 |
| Ctrl+K .      | Quote                        |
| Ctrl+] Ctrl+[ | Indent and unindent the line |
| Ctrl+K Right  | Indent the line              |
| Ctrl+K Left   | Unindent the line            |
| Ctrl+K D      | Insert the date and time     |
| Ctrl+K U      | Insert a UUID                |

"Check accessibility", in the command palette, opens a panel that looks for images without alt text, headings that skip a level, and links whose text says nothing. Choose a problem to select it in the text. The list follows what you write. It reads the text field that has the focus: in a form, put the focus in the body first. [Writing accessible documents](accessible-writing.md) says how to repair a problem, and what only you can check.

"About Gewrit", in the command palette, shows the version and the licences, and lists every extension that is in use, by package.

To make a link, select text and paste a web address. Ctrl+Shift+V pastes the address itself.

Tab moves the focus to the next control, as it does on other pages.

"Ctrl+K D" means: press Ctrl+K, let go, then press D. To insert a UUID, the site must use HTTPS or be on `localhost`.

[Accessibility](../.github/ACCESSIBILITY.md) says what works with a keyboard and assistive technology, and what does not yet.

## Documents and drafts

A document belongs to a **collection**, such as `blog` or `notes`. When you save a new one, Gewrit asks for the collection and a filename.

You do not lose text that you have not saved. Gewrit keeps it as a **draft** in your browser, so it survives a reload, and you can switch documents at any time. Drafts are listed under "Unsaved" when you press Ctrl+O. "Discard changes" goes back to the saved text.

"Delete document" removes the saved document. You cannot undo it.

## Where your text is kept

By default, in your browser: there is no account and no server. Each browser on each computer has its own documents.

- **The browser can clear its data,** for example when you clear the history of a site, when it needs space, or at the end of a private window.
- **There is no backup command yet.** It is on the [roadmap](roadmap.md). Keep a copy of anything that you cannot lose.
- **Drafts stay on a shared computer.** They are plain text in the browser, also when a server holds the documents. Anyone who uses the same browser profile can read them.
- **Two Gewrit folders on one site** (the same domain) share this data.

## Settings

Settings are in `gewrit.config.json`, next to `index.html`. There is no settings screen yet.

```json
{
	"packages": ["…"],
	"settings": {
		"storage-local.collections": "blog, notes",
		"text-insert.dateFormat": "iso",
		"text-insert.passwordLength": 12,
		"text-insert.passphraseWords": 6
	}
}
```

`text-insert.dateFormat` is `iso`, `date` or `locale`. To change the collections of documents in the browser, change `storage-local.collections`.

## Content types

A content type gives the documents of one collection a form. The fields are kept as YAML front matter, so the document stays a text file.

1. Make `content-types.js` next to `index.html`:

```js
export const name = 'My content types';

export const extensions = [
	{
		type: 'contentType',
		alias: 'My.ContentType.Post',
		name: 'Blog post',
		meta: {
			collection: 'blog',
			label: 'blog post',
			filename: '{date}-{title}',
			properties: [
				{ key: 'title', label: 'Title', propertyEditor: 'Gw.PropertyEditor.Text' },
				{ key: 'date', label: 'Date', propertyEditor: 'Gw.PropertyEditor.Date', default: 'today' },
			],
		},
	},
];
```

2. Add `"content-types.js"` to `packages` in `gewrit.config.json`, and check that `storage-local.collections` names the collection.
3. Reload. The command "New blog post" opens the form. "Edit as text" shows the front matter.

The [author guide](extending.md#content-types-and-property-editors) lists the field types, and [`examples/content-types`](../examples/content-types/index.js) has three more content types.

## Optional packages

Gewrit comes with packages that it does not load. To add one, list it in `gewrit.config.json` and reload. For example, [`text-transform`](../packages/text-transform/README.md) adds commands to change case, sort lines and more:

```json
"packages/text-transform.js"
```

To remove a feature, take its line out.

## Server storage and images

- To keep documents as text files on your server, use the [storage server](../apps/storage-php/README.md).
- To upload images and put them in your text, use the [media server](../apps/media-php/README.md).

Both are PHP, and both need a login.

## Login

Gewrit has **no built-in authentication**. Anyone who can open the URL can use the editor.

- With documents in the browser, a visitor sees only the documents of their own browser.
- With server storage, your web server must do the login. The PHP servers refuse every request without one ([ADR 124](adr/0124-the-web-server-does-the-login.md)).

On Apache, make a password file outside the web root:

```sh
htpasswd -B -c /home/you/.htpasswd yourname
```

Then put this in `.htaccess` in the Gewrit folder:

```apache
# HTTPS only: HTTP Basic sends the password as it is.
SSLRequireSSL
AuthType Basic
AuthName "Gewrit"
AuthUserFile /home/you/.htpasswd
Require valid-user
```

Before you use it with a server, follow the [login steps of the storage server](../apps/storage-php/README.md#login): they have the full setup, a check that the password is really asked for, and a warning about nginx.

A login in the app is on the [roadmap](roadmap.md).
