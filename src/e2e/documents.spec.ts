import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	// The editor loads lazily, and takes the focus when it is ready.
	await expect(page.getByRole('textbox', { name: 'Editor' })).toBeFocused();
});

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

/** Open a document from the drawer. */
async function open(page: Page, id: RegExp) {
	await page.getByRole('button', { name: 'Documents' }).click();
	await page.getByRole('button', { name: id }).click();
}

const ids = (page: Page, collection: string) =>
	page.evaluate(
		async (c) => ((await (await fetch(`/api/collections/${c}/documents`)).json()) as { id: string }[]).map((d) => d.id),
		collection,
	);

test('browses the documents, opens one, and names it in the page title', async ({ page }) => {
	await page.getByRole('button', { name: 'Documents' }).click();
	await expect(page.getByRole('button', { name: /2026-09-02-hello-gewrit/ })).toBeVisible();
	await page.getByRole('combobox', { name: 'Collection' }).selectOption('notes');
	await expect(page.getByRole('button', { name: /scratch/ })).toBeVisible();
	await page.getByRole('combobox', { name: 'Collection' }).selectOption('blog');
	await page.getByRole('searchbox', { name: 'Filter documents…' }).fill('old');
	await expect(page.getByRole('button', { name: /2008-03-09-an-old-post/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /hello-gewrit/ })).toHaveCount(0);

	await page.getByRole('button', { name: /2008-03-09-an-old-post/ }).click();
	await expect(editor(page)).toHaveValue(/An old post/);
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');
	await expect(editor(page)).toBeFocused();
});

test('the shortcut opens the drawer, and closes it again', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+K');
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('ControlOrMeta+Shift+K');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('marks unsaved changes in the title, and saves with Ctrl+S', async ({ page }) => {
	await open(page, /2008-03-09-an-old-post/);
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
	await open(page, /2008-03-09-an-old-post/);
	await page.getByRole('button', { name: 'New document', exact: true }).click();
	await expect(editor(page)).toHaveValue(/^---\ntitle: \ndate: \d{4}-\d{2}-\d{2}\nslug: \ntags: \n---\n\n$/);
	await page.keyboard.type('My new post');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByText('Saved.')).toBeVisible();
	await expect(editor(page)).toHaveValue(/slug: my-new-post\n/);
	expect(await ids(page, 'blog')).toEqual(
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
	expect(await ids(page, 'notes')).toContain('just-a-note');
	await expect(page).toHaveTitle('just-a-note — Gewrit');
});

test('asks before it throws unsaved changes away', async ({ page }) => {
	await page.keyboard.type('Precious text');
	await page.getByRole('button', { name: 'New document', exact: true }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('Discard your unsaved changes?')).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(editor(page)).toHaveValue('Precious text');

	await page.getByRole('button', { name: 'New document', exact: true }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
	await expect(editor(page)).toHaveValue(/^---\ntitle: /);
});

test('asks what to do when the document changed on the server', async ({ page }) => {
	await open(page, /2008-03-09-an-old-post/);
	await page.evaluate(() =>
		fetch('/api/collections/blog/documents/2008-03-09-an-old-post', {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json', 'If-Match': '*' },
			body: JSON.stringify({ text: 'Someone else was here.' }),
		}),
	);
	await editor(page).click();
	await page.keyboard.type('My text. ');
	await page.keyboard.press('ControlOrMeta+S');

	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('The document changed')).toBeVisible();
	await dialog.getByRole('button', { name: 'Overwrite' }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	const text = await page.evaluate(
		async () => (await (await fetch('/api/collections/blog/documents/2008-03-09-an-old-post')).json()).text as string,
	);
	expect(text).toContain('My text. ');
});
