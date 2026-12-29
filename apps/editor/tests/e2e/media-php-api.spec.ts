// The HTTP API of apps/media-php, against PHP's development server (see serve-php.ts).
import { mkdir, readdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, TestInfo } from '@playwright/test';
import { avif, gif, jpeg, png, webp } from './images.ts';
import { mediaFile, phpPort, phpUrl, uniqueId } from './php-site.ts';

test.use({ baseURL: phpUrl });

const url = (name?: string): string => (name === undefined ? '/media/' : `/media/?${new URLSearchParams({ name })}`);

/** A folder of its own for one test, and the header that makes the server use it. */
async function ownFolder(info: TestInfo): Promise<{ folder: string; headers: Record<string, string> }> {
	const folder = uniqueId(info);
	await mkdir(mediaFile('', folder));
	return { folder, headers: { 'X-Test-Folder': folder } };
}

const put = (request: APIRequestContext, name: string, data: Buffer, headers?: Record<string, string>) =>
	request.put(url(name), { data: { data: data.toString('base64') }, headers });

test('stores each image type under a safe name, with the extension of its content', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	const cases: [string, Buffer, string][] = [
		['My Photo.JPG', jpeg, 'my-photo.jpg'],
		['shot.jpeg', png, 'shot.png'],
		['moving.gif', gif, 'moving.gif'],
		['pic', webp, 'pic.webp'],
		['new_one.avif', avif, 'new_one.avif'],
		['x.php.jpg', jpeg, 'x-php.jpg'],
		['../../up.png', png, 'up.png'],
		['.htaccess', png, 'image.png'],
		['Æblegrød på bordet.png', png, 'blegr-d-p-bordet.png'],
		[`${'a'.repeat(300)}.png`, png, `${'a'.repeat(100)}.png`],
	];
	for (const [name, data, stored] of cases) {
		const response = await put(request, name, data, headers);
		expect(response.status(), name).toBe(200);
		expect(await response.json()).toEqual({ name: stored, url: `/assets/media/${stored}` });
		expect(await readFile(mediaFile(stored, folder))).toEqual(data);
	}
});

test('never replaces a file: a taken name gets a number', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	await writeFile(mediaFile('a.png', folder), 'mine');
	for (const stored of ['a-2.png', 'a-3.png']) {
		expect((await (await put(request, 'a.png', png, headers)).json()).name).toBe(stored);
	}
	expect(await readFile(mediaFile('a.png', folder), 'utf8')).toBe('mine');
});

test('takes images only, up to 10 MB', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	const others: [string, Buffer][] = [
		['script.jpg', Buffer.from('<?php echo 1;')],
		['logo.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
		['old.bmp', Buffer.from('BM6\0\0\0\0\0\0\0\x36\0\0\0(\0\0\0\x01\0\0\0\x01\0\0\0\x01\0\x18\0', 'latin1')],
		['empty.png', Buffer.alloc(0)],
	];
	for (const [name, data] of others) {
		const response = await put(request, name, data, headers);
		expect(response.status(), name).toBe(415);
		expect((await response.json()).kind).toBe('failed');
	}
	// More than the post_max_size of PHP, which a PUT must not be cut by.
	const large = Buffer.concat([png, Buffer.alloc(9 * 1024 * 1024)]);
	const response = await put(request, 'large.png', large, headers);
	expect(response.status()).toBe(200);
	expect((await readFile(mediaFile('large.png', folder))).length).toBe(large.length);

	const tooLarge = await put(request, 'huge.png', Buffer.concat([png, Buffer.alloc(10 * 1024 * 1024)]), headers);
	expect(tooLarge.status()).toBe(413);
	expect((await tooLarge.json()).kind).toBe('failed');
	expect(await readdir(mediaFile('', folder))).toEqual(['large.png']);
});

test('takes the bytes as base64 in JSON', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	for (const data of [{}, { data: 1 }, { data: 'not base64!' }, 'not json', png]) {
		const response = await request.put(url('a.png'), { data, headers });
		expect(response.status(), String(data)).toBe(400);
		expect((await response.json()).kind).toBe('invalid');
	}
	// More than a JSON body of the largest image can be.
	const response = await request.put(url('a.png'), { data: { data: 'A'.repeat(15 * 1024 * 1024) }, headers });
	expect(response.status()).toBe(413);
	expect(await readdir(mediaFile('', folder))).toEqual([]);
});

test('lists the images, newest first, and no other file', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	const file = async (name: string, seconds: number) => {
		await writeFile(mediaFile(name, folder), 'x'.repeat(seconds));
		await utimes(mediaFile(name, folder), seconds, seconds);
	};
	await file('old.jpg', 1);
	await file('New Photo.JPEG', 3);
	await file('middle.png', 2);
	for (const name of ['notes.txt', '.hidden.png', 'logo.svg']) await file(name, 4);
	await mkdir(mediaFile('folder.png', folder));

	const response = await request.get(url(), { headers });
	expect(await response.json()).toEqual([
		{ name: 'New Photo.JPEG', url: '/assets/media/New%20Photo.JPEG', size: 3 },
		{ name: 'middle.png', url: '/assets/media/middle.png', size: 2 },
		{ name: 'old.jpg', url: '/assets/media/old.jpg', size: 1 },
	]);
	expect(response.headers()['cache-control']).toBe('no-store');
	expect(response.headers()['access-control-allow-origin']).toBeUndefined();
});

test('leaves out a file whose name is not UTF-8', async ({ request }, info) => {
	// Windows cannot make such a name.
	test.skip(process.platform === 'win32');
	const { folder, headers } = await ownFolder(info);
	await writeFile(mediaFile('a.png', folder), 'x');
	await writeFile(
		Buffer.concat([Buffer.from(mediaFile('caf', folder)), Buffer.from([0xe9]), Buffer.from('.png')]),
		'x',
	);
	const response = await request.get(url(), { headers });
	expect(response.status()).toBe(200);
	expect((await response.json()).map((image: { name: string }) => image.name)).toEqual(['a.png']);
});

test('deletes an image, and nothing else', async ({ request }, info) => {
	const { folder, headers } = await ownFolder(info);
	await writeFile(mediaFile('a.png', folder), 'x');
	await writeFile(mediaFile('notes.txt', folder), 'x');

	for (const name of ['', '../a.png', 'x/a.png', 'x\\a.png', '.a.png', 'a.png\n', 'a\0.png', 'notes.txt']) {
		const response = await request.delete(url(name), { headers });
		expect(response.status(), JSON.stringify(name)).toBe(400);
		expect((await response.json()).kind).toBe('invalid');
	}
	expect((await request.delete(url('a.png'), { headers })).status()).toBe(204);
	const gone = await request.delete(url('a.png'), { headers });
	expect(gone.status()).toBe(404);
	expect((await gone.json()).kind).toBe('not-found');
	expect(await readdir(mediaFile('', folder))).toEqual(['notes.txt']);
});

test('refuses requests that make no sense', async ({ request }) => {
	expect((await request.put('/media/', { data: png })).status()).toBe(400);
	expect((await request.delete('/media/')).status()).toBe(400);
	expect((await request.get('/media/?name[]=x')).status()).toBe(400);
	expect((await request.post(url('a.png'), { data: png })).status()).toBe(405);
	expect((await request.patch(url('a.png'), { data: png })).status()).toBe(405);
});

test('says that the folder is missing, without its path', async ({ request }) => {
	const response = await request.get(url(), { headers: { 'X-Test-Folder': 'gone' } });
	expect(response.status()).toBe(500);
	expect(await response.json()).toEqual({ kind: 'failed', message: 'The media folder is missing.' });
});

test('answers without a login only to this computer', async () => {
	const status = (headers: Record<string, string>): Promise<number> =>
		new Promise((resolve, reject) => {
			httpRequest({ host: '127.0.0.1', port: phpPort, path: '/media/', headers }, (response) => {
				response.resume();
				resolve(response.statusCode!);
			})
				.on('error', reject)
				.end();
		});
	expect(await status({})).toBe(200);
	expect(await status({ Host: 'example.com' })).toBe(403);
	expect(await status({ Host: 'example.com', Authorization: 'Basic dXNlcjpwYXNz' })).toBe(403);
	expect(await status({ Host: 'example.com', 'X-Test-Login': 'user' })).toBe(200);
});
