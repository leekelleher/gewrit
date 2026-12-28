// The editor with its documents on the PHP server: the `storage-http` package and apps/storage-php (see serve-php.ts).
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openDocument, runCommand } from './commands.ts';
import { documentFile, phpUrl, uniqueId } from './php-site.ts';

test.use({ baseURL: phpUrl });

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const status = (page: Page) => page.locator('gw-status');

/** Write a document on the server, and open it by its URL. */
async function open(page: Page, id: string, text: string): Promise<string> {
	const file = documentFile('blog', `${id}.md`);
	await writeFile(file, text);
	await page.goto(`/#blog/${id}`);
	await expect(editor(page)).toHaveValue(text.replaceAll('\r\n', '\n'));
	return file;
}

test('lists a document of the server, opens it, and saves it to its file', async ({ page }, info) => {
	const id = uniqueId(info);
	const file = documentFile('blog', `${id}.md`);
	await writeFile(file, 'On the server\r\n');

	await page.goto('/');
	await expect(editor(page)).toBeFocused();
	await openDocument(page, id);
	await expect(editor(page)).toHaveValue('On the server\n');
	// A file with CRLF is not changed by being opened.
	await expect(page).toHaveTitle(`${id} — Gewrit`);

	await editor(page).fill('On the server, edited\n');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(status(page).getByText('Saved.')).toBeVisible();
	expect(await readFile(file, 'utf8')).toBe('On the server, edited\r\n');
});

test('saves a new document as a file', async ({ page }, info) => {
	const id = uniqueId(info);
	await page.goto('/');
	await expect(editor(page)).toBeFocused();
	await editor(page).fill('Brand new');
	await page.keyboard.press('ControlOrMeta+S');
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('combobox').selectOption('notes');
	await dialog.getByRole('textbox', { name: 'Filename' }).fill(id);
	await dialog.getByRole('button', { name: 'Save' }).click();

	await expect(status(page).getByText('Saved.')).toBeVisible();
	expect(await readFile(documentFile('notes', `${id}.txt`), 'utf8')).toBe('Brand new');
});

test('asks what to do when the file changed on the server', async ({ page }, info) => {
	const file = await open(page, uniqueId(info), 'First');
	await writeFile(file, 'Someone else was here.');
	await editor(page).fill('Mine');
	await page.keyboard.press('ControlOrMeta+S');

	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('The document changed')).toBeVisible();
	await dialog.getByRole('button', { name: 'Overwrite' }).click();
	await expect(status(page).getByText('Saved.')).toBeVisible();
	expect(await readFile(file, 'utf8')).toBe('Mine');
});

test('deletes the file of the open document', async ({ page }, info) => {
	const file = await open(page, uniqueId(info), 'To go');
	await runCommand(page, 'Delete document');
	await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(status(page)).toContainText('Deleted.');
	expect(existsSync(file)).toBe(false);
});

test('says when the server cannot be reached, and keeps the text as a draft', async ({ page }, info) => {
	const file = await open(page, uniqueId(info), 'First');
	await page.route('**/api/**', (route) => route.abort());
	await editor(page).fill('Typed while the server was away');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByText('The server cannot be reached.')).toBeVisible();
	expect(await readFile(file, 'utf8')).toBe('First');

	await page.unroute('**/api/**');
	await page.reload();
	await expect(editor(page)).toHaveValue('Typed while the server was away');
});
