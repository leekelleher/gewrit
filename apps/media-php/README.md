# Gewrit media server (PHP)

Keeps the images of a site in one folder, for the [`media`](../../packages/media/) package, over [its HTTP API](../../packages/media/README.md) ([ADR 126](../../docs/adr/0126-media-server.md)). It is one PHP file and a config, and needs no Composer, no rewrite rules and no build.

**Requirements:** PHP 8.6 or newer. To run it on a web host: Apache, and HTTPS.

## Install

1. Copy the files of the `media-php/` folder of the [release zip](https://github.com/leekelleher/gewrit/releases/latest) into `media/` in your Gewrit folder, for example `editor/media/`. `.htaccess` is a hidden file on some computers.
2. Rename `config.example.php` to `config.php`, and set `folder` and `url`.
3. In `editor/gewrit.config.json`, add `packages/media.js`.
4. Protect the Gewrit folder with a login, as [the storage server](../storage-php/README.md#login) describes. Without a login the server refuses every request. Check it there too, with `editor/media/` in place of `editor/api/`.

The images themselves are public files of your site: the login protects the upload, the list and the delete.

## On your own computer

PHP's own server needs no login, and answers only to `localhost`, `127.0.0.1` and `[::1]`. It refuses a request over its `post_max_size`, often 8 MB, and an upload is a third larger than its image: start it with `php -d post_max_size=16M -S …` to reach the limit of 10 MB.

## Good to know

- Only JPG, PNG, GIF, WebP and AVIF can be uploaded, up to 10 MB. The content of a file decides its type and its extension. SVG is refused: it can hold scripts.
- An upload never replaces a file. A taken name gets `-2`.
- Only the files directly in the folder are listed, and only images.
- An upload is JSON, because the firewall of a web host can refuse a body of an image type.
- The server stores a file as it gets it. The editor shrinks a JPG before it sends it.
- Delete removes the file, also when a page uses it. Keep backups.
