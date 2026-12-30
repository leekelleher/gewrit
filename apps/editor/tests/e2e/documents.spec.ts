import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seedDocuments, storedIds, storedText, storeDocument } from './seed.ts';
import { openDocument, runCommand } from './commands.ts';

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	// The editor loads lazily, and takes the focus when it is ready.
	await expect(page.getByRole('textbox', { name: 'Editor' })).toBeFocused();
});

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

/** Open a document from the palette. */
const open = openDocument;

// The condition of Save comes with the package: after a new deployment, or offline, its file could not load any more.
test('Mod+S needs no download of its condition', async ({ page }) => {
	await page.route(/open\.condition/, (route) => route.abort());
	await page.keyboard.type('Hello');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByRole('dialog')).toBeVisible();
});

test('lists the documents, filters them, opens one, and names it in the page title', async ({ page }) => {
	const options = page.getByRole('option');
	await page.keyboard.press('ControlOrMeta+O');
	await expect(options).toHaveCount(4);
	await page.getByRole('combobox').fill('notes/');
	await expect(options).toHaveCount(1);
	await expect(options.first()).toContainText('notes/scratch');
	await page.getByRole('combobox').fill('old');
	await expect(options).toHaveCount(1);
	await expect(options.first()).toContainText('blog/2008-03-09-an-old-post');

	await page.keyboard.press('Enter');
	await expect(editor(page)).toHaveValue(/An old post/);
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');
	await expect(editor(page)).toBeFocused();
});

test('the name of the document in the footer opens the list of documents', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await page
		.getByRole('button', { name: '● blog / 2008-03-09-an-old-post' })
		.or(page.getByRole('button', { name: 'blog / 2008-03-09-an-old-post' }))
		.click();
	await expect(page.getByRole('combobox')).toHaveValue('');
	await expect(page.getByRole('option')).toHaveCount(4);
});

test('marks unsaved changes in the title, and saves with Ctrl+S', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await editor(page).click();
	await page.keyboard.type('More text. ');
	await expect(page).toHaveTitle('● 2008-03-09-an-old-post — Gewrit');

	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.locator('gw-status').getByText('Saved.')).toBeVisible();
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');

	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.locator('gw-status').getByText('No changes to save.')).toBeVisible();
});

test('starts an empty document, and asks for a filename to save it', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await runCommand(page, 'New document');
	await expect(editor(page)).toHaveValue('');
	await page.keyboard.type('Just a note');
	await page.keyboard.press('ControlOrMeta+S');

	const dialog = page.getByRole('dialog');
	const filename = dialog.getByRole('textbox', { name: 'Filename' });
	await expect(filename).toHaveValue('');
	await filename.fill('not valid!');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.getByRole('alert')).toContainText('Use letters');

	await dialog.getByRole('combobox', { name: 'Collection' }).selectOption('notes');
	await filename.fill('scratch');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.getByRole('alert')).toContainText('already exists');

	await filename.fill('just-a-note');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(page.locator('gw-status').getByText('Saved.')).toBeVisible();
	expect(await storedIds(page, 'notes')).toContain('just-a-note');
	await expect(page).toHaveTitle('just-a-note — Gewrit');
});

test('keeps unsaved text, and asks only before it is discarded', async ({ page }) => {
	await page.keyboard.type('Precious text');
	await runCommand(page, 'New document');
	await expect(editor(page)).toHaveValue('');
	await expect(page.getByRole('dialog')).toHaveCount(0);

	await page.reload();
	await expect(editor(page)).toHaveValue('');
	await editor(page).fill('Other text');
	await runCommand(page, 'Discard changes');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Discard' }).click();
	await expect(editor(page)).toHaveValue('');
});

test('asks what to do when the document changed in the storage', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await storeDocument(page, 'blog/2008-03-09-an-old-post', 'Someone else was here.', 2);
	await editor(page).click();
	await page.keyboard.type('My text. ');
	await page.keyboard.press('ControlOrMeta+S');

	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('The document changed')).toBeVisible();
	await dialog.getByRole('button', { name: 'Overwrite' }).click();
	await expect(page.locator('gw-status').getByText('Saved.')).toBeVisible();
	expect(await storedText(page, 'blog/2008-03-09-an-old-post')).toContain('My text. ');
});

test('deletes the open document from the palette, after a question, and starts a new one', async ({ page }) => {
	const OLD = '2008-03-09-an-old-post';
	// A document that is not saved cannot be deleted: the command is not listed.
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await page.getByRole('combobox').fill('>delete');
	await expect(page.getByRole('option')).toHaveCount(0);
	await page.keyboard.press('Escape');
	// Not the combobox: a closed dialog hides it before its close event removes the palette.
	await expect(page.locator('gw-modal-host dialog')).toHaveCount(0);

	await open(page, OLD);
	await expect(page).toHaveURL(new RegExp(`#blog/${OLD}$`));

	// The question can be cancelled.
	await runCommand(page, 'Delete document');
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('Delete the document?');
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).toHaveCount(0);
	expect(await storedIds(page, 'blog')).toContain(OLD);

	await runCommand(page, 'Delete document');
	await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(page.locator('gw-status')).toContainText('Deleted.');
	expect(await storedIds(page, 'blog')).not.toContain(OLD);
	await expect(page).toHaveURL(/\/$/);
	await expect(editor(page)).toHaveValue('');
	await expect(editor(page)).toBeFocused();

	// The document is gone from the list too.
	await page.keyboard.press('ControlOrMeta+O');
	await expect(page.getByRole('option')).toHaveCount(3);
	await expect(page.getByRole('option').filter({ hasText: OLD })).toHaveCount(0);
});
