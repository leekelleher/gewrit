// PHP's development server with the built app, `apps/storage-php` in `api/` and `apps/media-php` in `media/`, on
// folders of test documents and images.
// Run by Playwright (see playwright.config.ts). It needs `php` on the path.
import { spawn } from 'node:child_process';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { documentFile, mediaFile, phpPort, phpSite } from './php-site.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

// 'gone' has no folder. Only a request that asks for it sees it, so that it does not break the list in the app.
const config = `<?php
$collections = [
	'blog' => __DIR__ . '/../data/blog/*.md',
	'notes' => __DIR__ . '/../data/notes/*.txt',
	'list' => __DIR__ . '/../data/list/*.md',
];
if (isset($_SERVER['HTTP_X_TEST_GONE'])) $collections['gone'] = __DIR__ . '/../data/gone/*.md';
return ['collections' => $collections];
`;

// A test can name a folder of its own, so that what it lists is only what it put there.
const mediaConfig = `<?php
$folder = preg_replace('/[^A-Za-z0-9_-]/', '', $_SERVER['HTTP_X_TEST_FOLDER'] ?? '') ?: 'media';
return ['folder' => __DIR__ . "/../$folder", 'url' => '/assets/media/'];
`;

await rm(phpSite, { recursive: true, force: true });
await mkdir(join(phpSite, 'api'), { recursive: true });
for (const collection of ['blog', 'notes', 'list']) {
	await mkdir(join(phpSite, 'data', collection), { recursive: true });
}
await copyFile(path('../../../storage-php/index.php'), join(phpSite, 'api', 'index.php'));
await writeFile(join(phpSite, 'api', 'config.php'), config);

await mkdir(join(phpSite, 'media-api'), { recursive: true });
await mkdir(mediaFile(''), { recursive: true });
await copyFile(path('../../../media-php/index.php'), join(phpSite, 'media-api', 'index.php'));
await writeFile(join(phpSite, 'media-api', 'config.php'), mediaConfig);

// The list: only these files, and two that are not documents.
for (const name of ['2024-01-01-a.md', '2026-01-01-b.md', 'other.txt', '.hidden.md', 'has space.md']) {
	await writeFile(documentFile('list', name), 'x');
}
await mkdir(documentFile('list', 'folder.md'));

// Above the limit of the media server, so that its own check answers: PHP's server refuses a larger body itself.
const php = spawn(
	'php',
	['-d', 'post_max_size=16M', '-S', `127.0.0.1:${phpPort}`, '-t', path('../../dist'), path('./php-router.php')],
	{
		env: { ...process.env, GEWRIT_SITE: phpSite },
		// The server logs every request: only its errors are of use.
		stdio: ['ignore', 'inherit', 'ignore'],
	},
);
php.on('exit', (code) => process.exit(code ?? 1));
