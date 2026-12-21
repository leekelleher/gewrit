import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seedDocuments, storedIds } from './seed.ts';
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

test('lists the documents, filters them, opens one, and names it in the page title', async ({ page }) => {
	const options = page.getByRole('option');
	await page.keyboard.press('ControlOrMeta+P');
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
	await expect(page.getByText('Saved.')).toBeVisible();
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');

	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByText('No changes to save.')).toBeVisible();
});

test('creates a document with the id from its front matter', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await runCommand(page, 'New document');
	await expect(editor(page)).toHaveValue(/^---\ntitle: \ndate: \d{4}-\d{2}-\d{2}\nslug: \ntags: \n---\n\n$/);
	await page.keyboard.type('My new post');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByText('Saved.')).toBeVisible();
	await expect(editor(page)).toHaveValue(/slug: my-new-post\n/);
	expect(await storedIds(page, 'blog')).toEqual(
		expect.arrayContaining([expect.stringMatching(/^\d{4}-\d{2}-\d{2}-my-new-post$/)]),
	);
});

test('asks for a collection and an id when there is no front matter', async ({ page }) => {
	await page.keyboard.type('Just a note');
	await page.keyboard.press('ControlOrMeta+S');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('textbox', { name: 'Id' })).toHaveValue('just-a-note');

	await dialog.getByRole('textbox', { name: 'Id' }).fill('not valid!');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.getByRole('alert')).toBeVisible();

	await dialog.getByRole('combobox', { name: 'Collection' }).selectOption('notes');
	await dialog.getByRole('textbox', { name: 'Id' }).fill('just-a-note');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	expect(await storedIds(page, 'notes')).toContain('just-a-note');
	await expect(page).toHaveTitle('just-a-note — Gewrit');
});

test('asks before it throws unsaved changes away', async ({ page }) => {
	await page.keyboard.type('Precious text');
	await runCommand(page, 'New document');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('Discard your unsaved changes?')).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(editor(page)).toHaveValue('Precious text');

	await runCommand(page, 'New document');
	await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
	await expect(editor(page)).toHaveValue(/^---\ntitle: /);
});

test('asks what to do when the document changed in the storage', async ({ page }) => {
	await open(page, '2008-03-09-an-old-post');
	await page.evaluate(() =>
		localStorage.setItem(
			'gewrit:local:blog/2008-03-09-an-old-post',
			JSON.stringify({ text: 'Someone else was here.', version: 2 }),
		),
	);
	await editor(page).click();
	await page.keyboard.type('My text. ');
	await page.keyboard.press('ControlOrMeta+S');

	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('The document changed')).toBeVisible();
	await dialog.getByRole('button', { name: 'Overwrite' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	const text = await page.evaluate(
		() => JSON.parse(localStorage.getItem('gewrit:local:blog/2008-03-09-an-old-post')!).text as string,
	);
	expect(text).toContain('My text. ');
});

test('deletes the open document from the palette, after a question, and starts a new one', async ({ page }) => {
	const OLD = '2008-03-09-an-old-post';
	// A document that is not saved cannot be deleted: the command is not listed.
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await page.getByRole('combobox').fill('>delete');
	await expect(page.getByRole('option')).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('combobox')).toHaveCount(0);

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
	await expect(editor(page)).toHaveValue(/^---\ntitle: /);
	await expect(editor(page)).toBeFocused();

	// The document is gone from the list too.
	await page.keyboard.press('ControlOrMeta+P');
	await expect(page.getByRole('option')).toHaveCount(3);
	await expect(page.getByRole('option').filter({ hasText: OLD })).toHaveCount(0);
});
