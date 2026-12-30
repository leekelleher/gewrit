# Gewrit storage server (PHP)

Keeps Gewrit's documents as text files on a server. It is two PHP files and needs no Composer, no rewrite rules and no build. The editor talks to it with the [`storage-http`](../../packages/storage-http/) package, over [its HTTP API](../../packages/storage-http/README.md) ([ADR 123](../../docs/adr/0123-php-storage-server.md)).

**Requirements:** PHP 8.6 or newer. To run it on a web host: Apache, and HTTPS.

## Install

1. Download `gewrit-<version>.zip` from the [latest release](https://github.com/leekelleher/gewrit/releases/latest), unzip it, and copy its `gewrit/` folder to your site, for example as `editor/`.
2. Copy the files of its `storage-php/` folder into `editor/api/`. `.htaccess` is a hidden file on some computers.
3. Rename `config.example.php` to `config.php`, and set your collections.
4. In `editor/gewrit.config.json`, replace `packages/storage-local.js` with `packages/storage-http.js`.
5. Set up the login, below.

## Config

One line for each collection: its id, and the files that are its documents.

```php
<?php
return [
	'collections' => [
		'blog' => __DIR__ . '/../../documents/blog/*.md',
		'notes' => __DIR__ . '/../../documents/notes/*.txt',
	],
];
```

- Only the files directly in the folder count. The name without the extension is the id of the document, and a name that is not a valid id (a space, a leading dot) is left out.
- The folder must exist, and PHP must be able to write in it.
- Keep the folders outside the web root, or protect them.

## Login

The web server asks for the password, and PHP has no login code of its own ([ADR 124](../../docs/adr/0124-the-web-server-does-the-login.md)). Without a login the server refuses every request.

Make a password file outside the web root:

```sh
htpasswd -B -c /home/you/.htpasswd yourname
```

Then protect the whole Gewrit folder, in `editor/.htaccess`:

```apache
# HTTPS only: HTTP Basic sends the password as it is.
SSLRequireSSL
AuthType Basic
AuthName "Gewrit"
AuthUserFile /home/you/.htpasswd
Require valid-user

# Filenames stay the same between versions, so the browser must ask each time.
<IfModule mod_expires.c>
ExpiresActive Off
</IfModule>
<IfModule mod_headers.c>
Header setifempty Cache-Control "no-cache"
# No other page may show the editor in a frame.
Header always set Content-Security-Policy "frame-ancestors 'none'"
</IfModule>
```

The host must allow these lines in `.htaccess` (`AllowOverride`).

**Check it before you use it.** Remove the four login lines above, and `Require valid-user` from `editor/api/.htaccess`. Then this must answer `403`:

```sh
curl -i -u somebody:anything https://example.com/editor/api/
```

If it answers with your collections, your host tells PHP that a user is logged in when nobody checked the password: do not use the server there. Put the lines back after the check.

If the server answers `403` after you logged in, your host does not give PHP the login (`AUTH_TYPE` and `REMOTE_USER`), which some CGI setups do not.

**nginx is not supported:** it can give PHP a user name that it did not check.

## On your own computer

PHP's own server needs no login. It answers only to `localhost`, `127.0.0.1` and `[::1]`:

```sh
php -S 127.0.0.1:8787 -t path/to/editor
```

## A URL other than `api/`

The server can sit at another path of the same site. Name it in `gewrit.config.json`, relative to the page:

```json
{ "settings": { "storage-http.url": "/server/" } }
```

A server outside the Gewrit folder needs the login in its own folder too. Another origin does not work.

## Good to know

- The server sends line ends as LF, and a file that has CRLF keeps it.
- Delete removes the file. Keep backups.
- Writes and deletes in one folder wait for each other, through the file `.gewrit-lock`. Another program that writes the files does not take part.
- HTTP Basic has no log out.
- Saving and deleting use `PUT` and `DELETE`. A host that blocks them cannot run the server.
