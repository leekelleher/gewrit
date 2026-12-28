import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

const editorOf = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const HELLO = './#blog/2026-09-02-hello-gewrit';
const OLD = './#blog/2008-03-09-an-old-post';

/** A page with a document open. */
async function open(context: BrowserContext, url: string): Promise<Page> {
	const page = await context.newPage();
	await seedDocuments(page);
	await page.goto(url);
	await expect(editorOf(page)).not.toHaveValue('');
	return page;
}

test('shows in one page what is typed in the other, and no other document changes', async ({ context }) => {
	const first = await open(context, HELLO);
	const second = await open(context, HELLO);
	const third = await open(context, OLD);
	await editorOf(first).fill('Typed in the first');
	await expect(editorOf(second)).toHaveValue('Typed in the first');
	await expect(editorOf(third)).toHaveValue(/old post/);
});

test('saves in the second page without a conflict after a save in the first', async ({ context }) => {
	const first = await open(context, HELLO);
	const second = await open(context, HELLO);
	await editorOf(first).fill('Saved by the first');
	await first.keyboard.press('ControlOrMeta+s');
	await expect(first.locator('gw-status').getByText('Saved.')).toBeVisible();
	await expect(second).not.toHaveTitle(/●/);
	await expect(editorOf(second)).toHaveValue('Saved by the first');

	await editorOf(second).fill('Saved by the second');
	await second.keyboard.press('ControlOrMeta+s');
	await expect(second.locator('gw-status').getByText('Saved.')).toBeVisible();
});

test('keeps the text in one page when the other deletes the document', async ({ context }) => {
	const first = await open(context, HELLO);
	const second = await open(context, HELLO);
	await runCommand(first, 'Delete document');
	await first.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
	await expect(second.locator('gw-status').getByText('Deleted in another tab.')).toBeVisible();
	await expect(editorOf(second)).toHaveValue(/Hello, Gewrit/);
});
