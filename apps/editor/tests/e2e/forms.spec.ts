import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openDocument, runCommand } from './commands.ts';
import { CONTENT_TYPES_PACKAGE, openApp } from './packages.ts';
import { seedDocuments, storedText } from './seed.ts';

const PACKAGES = [
	'packages/text.js',
	'packages/markdown.js',
	'packages/storage-local.js',
	'packages/documents.js',
	'packages/forms.js',
	'packages/text-insert.js',
	CONTENT_TYPES_PACKAGE,
];
const SETTINGS = { 'storage-local.collections': 'blog, notes, puzzles, reviews' };

const textbox = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const bodyOf = (page: Page) => textbox(page, 'Editor');
const filename = (page: Page) => page.getByRole('dialog').getByLabel('Filename');

const open = (page: Page) => openApp(page, PACKAGES, SETTINGS);

/** Save a new document with the filename that is suggested, after checking it. */
async function saveNew(page: Page, suggested: string): Promise<void> {
	await page.keyboard.press('ControlOrMeta+s');
	await expect(filename(page)).toHaveValue(suggested);
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveCount(0);
	await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
	await expect(page.locator('gw-status').getByText('Saved.')).toBeVisible();
}

/** Put a text in the storage, then open the app on it. */
async function openStored(page: Page, key: string, text: string): Promise<void> {
	const [collection, id] = key.split('/') as [string, string];
	await seedDocuments(page, { [collection]: { [id]: text } });
	await open(page);
	await page.goto(`/#${key}`);
}

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date(2026, 11, 28, 14, 5));
	await seedDocuments(page);
});

test('writes a blog post', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New blog post');
	await expect(textbox(page, 'Title')).toBeFocused();
	await expect(page).not.toHaveTitle(/●/);
	await page.keyboard.type('Winter in the Garden');
	await textbox(page, 'Tags').fill('garden');
	await page.keyboard.press('Enter');
	await bodyOf(page).fill('The first snow fell today.\n');
	await saveNew(page, '2026-12-28-winter-in-the-garden');
	expect(await storedText(page, 'blog/2026-12-28-winter-in-the-garden')).toBe(
		'---\ndate: 2026-12-28\ntitle: Winter in the Garden\ntags:\n  - garden\n---\n\nThe first snow fell today.\n',
	);
});

test('notes a jigsaw puzzle, which has no body', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New jigsaw puzzle');
	await expect(textbox(page, 'Title')).toBeFocused();
	await page.keyboard.type('Blåbær');
	await page.getByRole('spinbutton', { name: 'Pieces' }).fill('1000');
	await page.getByRole('combobox', { name: 'Condition' }).selectOption('good');
	await page.getByRole('radio', { name: '4 / 5' }).check({ force: true });
	await expect(bodyOf(page)).toHaveCount(0);
	await saveNew(page, 'blaabaer');
	expect(await storedText(page, 'puzzles/blaabaer')).toBe(
		'---\ntitle: Blåbær\npieces: 1000\ncondition: good\nrating: 4\n---\n',
	);
});

test('reviews a movie', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New movie review');
	await textbox(page, 'Title').fill('Dune');
	await page.getByRole('spinbutton', { name: 'Year' }).fill('2021');
	await textbox(page, 'Summary').fill('Sand.\nMore sand.');
	await saveNew(page, 'dune-2021');
	expect(await storedText(page, 'reviews/dune-2021')).toBe(
		'---\nseen: 2026-12-28\ntitle: Dune\nyear: 2021\nsummary: |-\n  Sand.\n  More sand.\n---\n',
	);
});

test('keeps the keys and comments that have no field', async ({ page }) => {
	const text = '---\n# kept\ntitle: Old # also kept\nlayout: post\n---\n\nText.\n';
	await openStored(page, 'blog/kept', text);
	await textbox(page, 'Title').fill('New title');
	await page.keyboard.press('ControlOrMeta+s');
	await expect(page.locator('gw-status').getByText('Saved.')).toBeVisible();
	expect(await storedText(page, 'blog/kept')).toBe(text.replace('Old', 'New title'));
});

test('shows broken front matter as text', async ({ page }) => {
	await openStored(page, 'blog/broken', '---\ntitle: [\n---\n');
	await expect(page.locator('gw-status').getByText('The front matter cannot be read.')).toBeVisible();
	await expect(bodyOf(page)).toHaveValue('---\ntitle: [\n---\n');
});

test('keeps an odd value until it is replaced', async ({ page }) => {
	await openStored(page, 'reviews/odd', '---\ntitle: Odd\nrating: great\n---\n\n');
	await expect(page.getByText('great', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Replace' }).click();
	await expect(page.getByRole('radio', { name: '4 / 5' })).toBeAttached();
});

test('switches between the text and the form', async ({ page }) => {
	await open(page);
	await openDocument(page, 'An old post');
	await expect(textbox(page, 'Title')).toHaveValue('An old post');
	await runCommand(page, 'Edit as text');
	await expect(bodyOf(page)).toHaveValue(/^---\ntitle: An old post/);
	await bodyOf(page).fill('---\ntitle: A newer post\n---\n');
	await runCommand(page, 'Edit as form');
	await expect(textbox(page, 'Title')).toHaveValue('A newer post');
	await expect(page).toHaveTitle(/●/);
});

test('shows a form for a plain text that is saved in a collection with a content type', async ({ page }) => {
	await open(page);
	await bodyOf(page).fill('Plain text first.');
	await page.keyboard.press('ControlOrMeta+s');
	await filename(page).fill('plain');
	await page.getByRole('dialog').getByRole('combobox').selectOption('blog');
	await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
	await expect(textbox(page, 'Title')).toBeVisible();
	await expect(bodyOf(page)).toHaveValue('Plain text first.');
	await expect(page).not.toHaveTitle(/●/);
});

test('brings a form back after a reload', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New movie review');
	await textbox(page, 'Title').fill('Not saved yet');
	await page.reload();
	await expect(textbox(page, 'Title')).toHaveValue('Not saved yet');
});

test('shows in one page what is typed in the other', async ({ context }) => {
	const pages = [await context.newPage(), await context.newPage()] as const;
	for (const page of pages) {
		await seedDocuments(page);
		await open(page);
		await page.goto('/#blog/2008-03-09-an-old-post');
		await expect(textbox(page, 'Title')).toHaveValue('An old post');
	}
	await textbox(pages[0], 'Title').fill('Typed in the first');
	await expect(textbox(pages[1], 'Title')).toHaveValue('Typed in the first');
});

test('works with the keyboard: Tab moves on, and the commands act on the focused field', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New movie review');
	await expect(textbox(page, 'Title')).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.getByRole('spinbutton', { name: 'Year' })).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	await expect(textbox(page, 'Title')).toBeFocused();
	await page.keyboard.type('bold');
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('ControlOrMeta+b');
	await expect(textbox(page, 'Title')).toHaveValue('**bold**');
	await page.keyboard.press('End');
	await runCommand(page, 'Insert generated UUID (GUID)');
	await expect(textbox(page, 'Title')).toHaveValue(/^\*\*bold\*\*[0-9a-f-]{36}$/);
});

test('Tab moves the focus on from the body, and changes no text', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New movie review');
	await expect(textbox(page, 'Title')).toBeFocused();
	const body = page.getByRole('textbox', { name: 'Editor' });
	await body.fill('Text');
	await page.keyboard.press('Tab');
	await expect(body).not.toBeFocused();
	await expect(body).toHaveValue('Text');
});

test('the form has no accessibility violations', async ({ page }) => {
	await open(page);
	await runCommand(page, 'New jigsaw puzzle');
	await expect(textbox(page, 'Title')).toBeFocused();
	await runCommand(page, 'New blog post');
	await expect(bodyOf(page)).toBeVisible();
	await textbox(page, 'Tags').fill('a tag');
	await page.keyboard.press('Enter');
	// The app has no h1, with or without a form: that rule is about the page.
	const { violations } = await new AxeBuilder({ page }).disableRules('page-has-heading-one').analyze();
	expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
});
