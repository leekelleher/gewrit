import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

const editorOf = (page: Page) => page.getByRole('textbox');
const HELLO = './#blog/2026-09-02-hello-gewrit';
const OLD = './#blog/2008-03-09-an-old-post';

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
});

test('brings back typed text after a reload, and in a new page', async ({ page, context }) => {
	await page.goto('./');
	await editorOf(page).fill('Typed and not saved');
	await page.reload();
	await expect(editorOf(page)).toHaveValue('Typed and not saved');

	await page.close();
	const other = await context.newPage();
	await other.goto('./');
	await expect(editorOf(other)).toHaveValue('Typed and not saved');
});

test('keeps the changes of a document while another one is open', async ({ page }) => {
	await page.goto(HELLO);
	await expect(editorOf(page)).toHaveValue(/Hello/);
	await editorOf(page).fill('Changed here');
	await page.goto(OLD);
	await expect(editorOf(page)).toHaveValue(/old post/);
	await page.goBack();
	await expect(editorOf(page)).toHaveValue('Changed here');
});

test('finds a conflict when the document changed since the draft', async ({ page }) => {
	await page.goto('./');
	await page.evaluate(() =>
		localStorage.setItem(
			'gewrit:draft:doc:blog/2026-09-02-hello-gewrit',
			JSON.stringify({ text: 'An old draft', time: 1, version: '0' }),
		),
	);
	await page.goto(HELLO);
	await expect(editorOf(page)).toHaveValue('An old draft');
	await page.keyboard.press('ControlOrMeta+s');
	await expect(page.locator('gw-document-conflict')).toBeVisible();
});

test('keeps one draft for the new text of each page', async ({ page, context }) => {
	await page.goto('./');
	const other = await context.newPage();
	await seedDocuments(other);
	// A document that is loaded shows that the page has started: it takes no other new text after that.
	await other.goto(HELLO);
	await expect(editorOf(other)).toHaveValue(/Hello/);
	await editorOf(page).fill('The first');
	await runCommand(other, 'New document');
	await expect(editorOf(other)).toHaveValue('');
	await editorOf(other).fill('The second');
	await expect
		.poll(() =>
			page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('gewrit:draft:new:')).length),
		)
		.toBe(2);
});
