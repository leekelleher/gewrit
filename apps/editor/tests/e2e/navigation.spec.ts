import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seedDocuments } from './seed.ts';
import { openDocument } from './commands.ts';

// The document is in the URL, the footer names it, lists end on Enter, Mod+K and an
// arrow indent several lines, and the text-insert package inserts text with chords.
const OLD = '2008-03-09-an-old-post';
const HELLO = '2026-09-02-hello-gewrit';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const footer = (page: Page) => page.locator('gw-app footer');

async function boot(page: Page, path = '/') {
	await seedDocuments(page);
	await page.goto(path);
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	// The editor loads lazily, and takes the focus when it is ready.
	await expect(editor(page)).toBeFocused();
}

/** Open a document from the palette. */
async function open(page: Page, id: string) {
	await openDocument(page, id);
	await expect(page).toHaveURL(new RegExp(`#blog/${id}$`));
}

test.describe('the URL', () => {
	test('names the open document, and a reload opens it again', async ({ page }) => {
		await boot(page);
		await open(page, OLD);
		await expect(editor(page)).toHaveValue(/An old post/);
		await page.reload();
		await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
		await expect(editor(page)).toHaveValue(/An old post/);
		await expect(page).toHaveURL(new RegExp(`#blog/${OLD}$`));
	});

	test('a link with a hash opens that document', async ({ page }) => {
		await boot(page, `/#blog/${HELLO}`);
		await expect(editor(page)).toHaveValue(/Hello, Gewrit/);
		await expect(page).toHaveTitle(`${HELLO} — Gewrit`);
	});

	test('a document that is not there is reported, and the hash goes', async ({ page }) => {
		await seedDocuments(page);
		await page.goto('/#blog/nope');
		await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
		await expect(page.locator('gw-notification-host [aria-live="polite"]')).toContainText('Document not found');
		await expect(page).toHaveURL(/\/$/);
	});

	test('Back and Forward switch documents', async ({ page }) => {
		await boot(page);
		await open(page, OLD);
		await open(page, HELLO);
		await expect(editor(page)).toHaveValue(/Hello, Gewrit/);
		await page.evaluate(() => history.back());
		await expect(editor(page)).toHaveValue(/An old post/);
		await page.evaluate(() => history.forward());
		await expect(editor(page)).toHaveValue(/Hello, Gewrit/);
	});

	test('Back with unsaved changes switches, and Forward brings them back', async ({ page }) => {
		await boot(page);
		await open(page, OLD);
		await open(page, HELLO);
		await editor(page).click();
		await page.keyboard.type('mine ');
		await page.evaluate(() => history.back());
		await expect(editor(page)).toHaveValue(/An old post/);
		await page.evaluate(() => history.forward());
		await expect(editor(page)).toHaveValue(/mine /);
	});
});

test.describe('the footer', () => {
	test('names the document, marks unsaved changes, and opens the palette on a click', async ({ page }) => {
		await boot(page);
		await expect(footer(page).getByRole('button')).toHaveCount(0);
		await open(page, OLD);
		await expect(footer(page).getByRole('button', { name: `blog / ${OLD}` })).toBeVisible();
		await expect(footer(page).getByRole('img', { name: 'Unsaved changes' })).toHaveCount(0);

		await editor(page).click();
		await page.keyboard.type('x');
		await expect(footer(page).getByRole('img', { name: 'Unsaved changes' })).toBeVisible();

		await footer(page).getByRole('button').click();
		await expect(page.getByRole('dialog')).toBeVisible();
	});
});

test.describe('editing', () => {
	test.beforeEach(async ({ page }) => boot(page));

	test('Enter on an empty list item ends the list', async ({ page }) => {
		await page.keyboard.type('- one');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await expect(editor(page)).toHaveValue('- one\n');
		await page.keyboard.type('plain');
		await expect(editor(page)).toHaveValue('- one\nplain');
	});

	test('Mod+K with an arrow indents every selected line, and takes it back', async ({ page }) => {
		await page.keyboard.type('a');
		await page.keyboard.press('Enter');
		await page.keyboard.type('b');
		await page.keyboard.press('ControlOrMeta+A');
		await page.keyboard.press('ControlOrMeta+K');
		await page.keyboard.press('ArrowRight');
		await expect(editor(page)).toHaveValue('  a\n  b');
		await page.keyboard.press('ControlOrMeta+K');
		await page.keyboard.press('ArrowLeft');
		await expect(editor(page)).toHaveValue('a\nb');
	});
});

test.describe('headings', () => {
	test.beforeEach(async ({ page }) => boot(page));

	test('Mod+K H goes through the heading levels', async ({ page }) => {
		await page.keyboard.type('Title');
		for (const value of ['## Title', '### Title', '#### Title', 'Title']) {
			await page.keyboard.press('ControlOrMeta+K');
			await page.keyboard.press('h');
			await expect(editor(page)).toHaveValue(value);
		}
	});
});

test.describe('text-insert', () => {
	test.beforeEach(async ({ page }) => boot(page));

	test('Mod+K D inserts the date and the time', async ({ page }) => {
		await page.keyboard.press('ControlOrMeta+K');
		await page.keyboard.press('d');
		await expect(editor(page)).toHaveValue(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
	});

	test('Mod+K U inserts a UUID', async ({ page }) => {
		await page.keyboard.press('ControlOrMeta+K');
		await page.keyboard.press('u');
		await expect(editor(page)).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	});
});
