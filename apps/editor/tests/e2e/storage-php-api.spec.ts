// The HTTP API of apps/storage-php, against PHP's development server (see serve-php.ts).
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { lstat, readFile, symlink, writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { documentFile, phpPort, phpUrl, uniqueId } from './php-site.ts';

test.use({ baseURL: phpUrl });

const url = (collection?: string, id?: string, version?: string): string => {
	const query = new URLSearchParams();
	if (collection !== undefined) query.set('collection', collection);
	if (id !== undefined) query.set('id', id);
	if (version !== undefined) query.set('version', version);
	return `/api/?${query}`;
};

/** A GET with headers that `fetch` does not let a caller set, such as `Host`. */
const status = (headers: Record<string, string>): Promise<number> =>
	new Promise((resolve, reject) => {
		httpRequest({ host: '127.0.0.1', port: phpPort, path: '/api/', headers }, (response) => {
			response.resume();
			resolve(response.statusCode!);
		})
			.on('error', reject)
			.end();
	});

test('lists the collections', async ({ request }) => {
	const response = await request.get('/api/');
	expect(await response.json()).toEqual([
		{ id: 'blog', label: 'blog' },
		{ id: 'notes', label: 'notes' },
		{ id: 'list', label: 'list' },
	]);
	expect(response.headers()['cache-control']).toBe('no-store');
	expect(response.headers()['access-control-allow-origin']).toBeUndefined();
});

test('lists the documents of a collection, highest id first, and no other file', async ({ request }) => {
	const response = await request.get(url('list'));
	expect(await response.json()).toEqual([{ id: '2026-01-01-b' }, { id: '2024-01-01-a' }]);
});

test('creates, reads, saves and deletes a document', async ({ request }, info) => {
	const id = uniqueId(info);
	const file = documentFile('blog', `${id}.md`);

	const created = await request.put(url('blog', id), { data: { text: 'One æøå\n' } });
	expect(created.status()).toBe(200);
	const { version } = await created.json();
	expect(await readFile(file, 'utf8')).toBe('One æøå\n');

	const read = await request.get(url('blog', id));
	expect(await read.json()).toEqual({ id, text: 'One æøå\n', version });

	const saved = await request.put(url('blog', id), { data: { text: 'Two\n', version } });
	const next = (await saved.json()).version;
	expect(next).not.toBe(version);
	expect(await readFile(file, 'utf8')).toBe('Two\n');

	const deleted = await request.delete(url('blog', id, next));
	expect(deleted.status()).toBe(204);
	const gone = await request.get(url('blog', id));
	expect(gone.status()).toBe(404);
	expect((await gone.json()).kind).toBe('not-found');
});

test('does not overwrite or delete what it did not read', async ({ request }, info) => {
	const id = uniqueId(info);
	const file = documentFile('notes', `${id}.txt`);
	const { version } = await (await request.put(url('notes', id), { data: { text: 'mine' } })).json();

	const taken = await request.put(url('notes', id), { data: { text: 'other' } });
	expect(taken.status()).toBe(409);
	expect((await taken.json()).kind).toBe('exists');

	// A change on disk, within the same second.
	await writeFile(file, 'theirs');
	const stale = await request.put(url('notes', id), { data: { text: 'mine again', version } });
	expect(stale.status()).toBe(412);
	expect((await stale.json()).kind).toBe('conflict');
	expect((await request.delete(url('notes', id, version))).status()).toBe(412);
	expect(await readFile(file, 'utf8')).toBe('theirs');

	expect((await request.put(url('notes', id), { data: { text: 'forced', version: '*' } })).status()).toBe(200);
	expect(await readFile(file, 'utf8')).toBe('forced');
	expect((await request.delete(url('notes', id, '*'))).status()).toBe(204);

	const missing = await request.put(url('notes', id), { data: { text: 'x', version: '*' } });
	expect(missing.status()).toBe(404);
	expect((await request.delete(url('notes', id, '*'))).status()).toBe(404);
});

/**
 * Another writer: it holds the lock of the collection, changes the document after a moment, and lets go. It resolves
 * once it holds the lock.
 */
async function otherWriter(file: string): Promise<void> {
	const code = `$lock = fopen($argv[1], "c"); flock($lock, LOCK_EX); echo "locked"; usleep(500000);
		file_put_contents($argv[2], "theirs");`;
	const php = spawn('php', ['-r', code, join(dirname(file), '.gewrit-lock'), file]);
	await once(php.stdout, 'data');
}

test('waits for another writer before it compares the version', async ({ request }, info) => {
	const id = uniqueId(info);
	const file = documentFile('notes', `${id}.txt`);
	const { version } = await (await request.put(url('notes', id), { data: { text: 'mine' } })).json();

	await otherWriter(file);
	const save = await request.put(url('notes', id), { data: { text: 'mine again', version } });
	expect(save.status()).toBe(412);
	expect(await readFile(file, 'utf8')).toBe('theirs');

	// The version is that of the content, so the first one counts again.
	await writeFile(file, 'mine');
	await otherWriter(file);
	expect((await request.delete(url('notes', id, version))).status()).toBe(412);
	expect(await readFile(file, 'utf8')).toBe('theirs');
});

test('does not create over a document that another writer makes meanwhile', async ({ request }, info) => {
	const id = uniqueId(info);
	const file = documentFile('notes', `${id}.txt`);

	await otherWriter(file);
	const created = await request.put(url('notes', id), { data: { text: 'mine' } });
	expect(created.status()).toBe(409);
	expect(await readFile(file, 'utf8')).toBe('theirs');
});

test('saves through a symbolic link, and keeps the link', async ({ request }, info) => {
	// Windows asks for a right of its own to make one.
	test.skip(process.platform === 'win32');
	const id = uniqueId(info);
	const target = documentFile('blog', `${id}.target`);
	const file = documentFile('blog', `${id}.md`);
	await writeFile(target, 'one');
	await symlink(target, file);

	const { version } = await (await request.get(url('blog', id))).json();
	expect((await request.put(url('blog', id), { data: { text: 'two', version } })).status()).toBe(200);
	expect((await lstat(file)).isSymbolicLink()).toBe(true);
	expect(await readFile(target, 'utf8')).toBe('two');
});

test('sends LF line ends, and keeps the CRLF of a file that has them', async ({ request }, info) => {
	const id = uniqueId(info);
	const file = documentFile('blog', `${id}.md`);
	await writeFile(file, 'a\r\nb\r\n');

	const { text, version } = await (await request.get(url('blog', id))).json();
	expect(text).toBe('a\nb\n');
	await request.put(url('blog', id), { data: { text: 'a\nc\n', version } });
	expect(await readFile(file, 'utf8')).toBe('a\r\nc\r\n');
});

test('refuses a file that is not UTF-8', async ({ request }, info) => {
	const id = uniqueId(info);
	await writeFile(documentFile('blog', `${id}.md`), Buffer.from([0xe6, 0x0a]));
	const response = await request.get(url('blog', id));
	expect(response.status()).toBe(500);
	expect((await response.json()).kind).toBe('failed');
});

test('refuses an id that is not a document id', async ({ request }) => {
	for (const id of ['', '../x', 'x/y', 'x\\y', '.x', '-x', 'x\n', 'x\0y']) {
		for (const response of [
			await request.get(url('blog', id)),
			await request.put(url('blog', id), { data: { text: 'x' } }),
			await request.delete(url('blog', id, '*')),
		]) {
			expect(response.status(), JSON.stringify(id)).toBe(400);
			expect((await response.json()).kind).toBe('invalid');
		}
	}
});

test('refuses a collection that the config does not name, and requests that make no sense', async ({ request }) => {
	for (const collection of ['other', '../blog', '']) {
		const response = await request.get(url(collection));
		expect(response.status(), collection).toBe(404);
		expect((await response.json()).kind).toBe('not-found');
	}
	expect((await request.get('/api/?collection[]=blog')).status()).toBe(400);
	expect((await request.get('/api/?collection=blog&id[]=x')).status()).toBe(400);
	for (const data of [{}, { text: 1 }, { text: 'x', version: 1 }, 'not json']) {
		expect((await request.put(url('blog', 'x'), { data })).status(), JSON.stringify(data)).toBe(400);
	}
	expect((await request.put(url('blog'), { data: { text: 'x' } })).status()).toBe(405);
	expect((await request.post(url('blog', 'x'), { data: { text: 'x' } })).status()).toBe(405);
});

test('says which folder is missing, without its path', async ({ request }) => {
	const response = await request.get(url('gone'), { headers: { 'X-Test-Gone': '1' } });
	expect(response.status()).toBe(500);
	expect(await response.json()).toEqual({ kind: 'failed', message: 'The folder of the collection "gone" is missing.' });
});

test('answers without a login only to this computer, by one of its own names', async () => {
	expect(await status({})).toBe(200);
	expect(await status({ Host: `localhost:${phpPort}` })).toBe(200);
	expect(await status({ Host: `[::1]:${phpPort}` })).toBe(200);
	// A proxy, or a name that somebody pointed at 127.0.0.1.
	expect(await status({ Host: 'example.com' })).toBe(403);
	expect(await status({ Host: 'localhost.example.com' })).toBe(403);
	// What the browser sends is not a login: only the web server can say that it checked it.
	expect(await status({ Host: 'example.com', Authorization: 'Basic dXNlcjpwYXNz' })).toBe(403);
	// The router sets what Apache sets after a login.
	expect(await status({ Host: 'example.com', 'X-Test-Login': 'user' })).toBe(200);
});
