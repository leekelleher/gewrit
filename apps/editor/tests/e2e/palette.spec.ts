import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

// A palette runs every command and opens documents, the recent ones first.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

/** The palette closes before its command runs. Wait until the command was remembered as recently used. */
const remembered = (page: Page) => page.waitForFunction(() => !!localStorage.getItem('gewrit:recent-commands'));
const search = (page: Page) => page.getByRole('combobox');
const options = (page: Page) => page.getByRole('option');

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('Mod+Shift+P lists the commands, filters them, runs one and returns the focus to the editor', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(search(page)).toBeFocused();
	await expect(search(page)).toHaveValue('>');
	await expect(options(page).first()).toBeVisible();

	await search(page).fill('>uuid insert');
	await expect(options(page)).toHaveCount(1);
	await expect(options(page).first()).toContainText('Insert generated UUID (GUID)');
	await page.keyboard.press('Enter');

	await expect(search(page)).toHaveCount(0);
	await expect(editor(page)).toHaveValue(/^[0-9a-f-]{36}$/);
	await expect(editor(page)).toBeFocused();
});

test('shows the shortcut of a command, and the arrow keys move the active row', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await search(page).fill('>date');
	await expect(options(page)).toHaveCount(1);
	await expect(options(page).first()).toContainText('Insert current date and time');
	await expect(options(page).first()).toContainText(/(Ctrl|Cmd)\+K D/);

	await search(page).fill('>random');
	await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('ArrowDown');
	await expect(options(page).nth(1)).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('ArrowUp');
	await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
});

test('F1 opens the palette and closes it again, and Escape closes it with the focus back in the editor', async ({
	page,
}) => {
	await page.keyboard.press('F1');
	await expect(search(page)).toBeFocused();
	await page.keyboard.press('F1');
	await expect(search(page)).toHaveCount(0);

	await page.keyboard.press('F1');
	await expect(search(page)).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(search(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});

test('the toolbar button opens the palette for the commands', async ({ page }) => {
	await page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Command palette' }).click();
	await expect(search(page)).toBeFocused();
	await expect(search(page)).toHaveValue('>');
});

test('Mod+O lists the documents, and opens the one that matches the words that are typed', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+O');
	await expect(search(page)).toHaveValue('');
	await expect(options(page)).toHaveCount(4);
	await expect(options(page).first()).toContainText('blog/2026-09-02-hello-gewrit');

	await search(page).fill('blog old');
	await expect(options(page)).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(editor(page)).toHaveValue(/An old post/);
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');
	await expect(editor(page)).toBeFocused();
});

test('the documents that were opened last come first, and the open one is not among them', async ({ page }) => {
	for (const text of ['scratch', 'old post']) {
		await page.keyboard.press('ControlOrMeta+O');
		await search(page).fill(text);
		await expect(options(page)).toHaveCount(1);
		await page.keyboard.press('Enter');
		await expect(search(page)).toHaveCount(0);
	}
	await expect(page).toHaveTitle('2008-03-09-an-old-post — Gewrit');

	await page.keyboard.press('ControlOrMeta+O');
	await expect(options(page)).toHaveCount(4);
	await expect(options(page).first()).toContainText('notes/scratch');

	// They are kept, so a reload shows them too.
	await page.keyboard.press('Escape');
	await page.reload();
	await expect(editor(page)).toBeFocused();
	await page.keyboard.press('ControlOrMeta+O');
	await expect(options(page).first()).toContainText('notes/scratch');
});

test('the other shortcut switches the mode', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(search(page)).toHaveValue('>');
	await page.keyboard.press('ControlOrMeta+O');
	await expect(search(page)).toHaveValue('');
	await expect(options(page).first()).toContainText('blog/');
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(search(page)).toHaveValue('>');
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(search(page)).toHaveCount(0);
});

test('a command from the palette that opens a dialog works', async ({ page }) => {
	await page.keyboard.type('Just a note');
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await search(page).fill('>save');
	await expect(options(page)).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Filename' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the commands keep the order of their packages, and the ones that were chosen last come first', async ({
	page,
}) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await search(page).fill('>random');
	await expect(options(page)).toHaveCount(2);
	await expect(options(page).first()).toContainText('Insert random password');
	await expect(options(page).nth(1)).toContainText('Insert random passphrase');

	await search(page).fill('>uuid');
	await expect(options(page)).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(search(page)).toHaveCount(0);
	await remembered(page);

	// They are kept, so a reload shows them too.
	await page.reload();
	await expect(editor(page)).toBeFocused();
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(options(page).first()).toContainText('Insert generated UUID');
	await expect(options(page).nth(1)).toContainText('Bold');
	await expect(page.getByRole('group', { name: 'Recently used' }).getByRole('option')).toHaveCount(1);
	await expect(page.getByRole('group', { name: 'Markdown' }).getByRole('option').first()).toContainText('Bold');
});

test('the palette sits near the top, and a click outside it closes it', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await expect(search(page)).toBeFocused();
	const box = (await page.getByRole('dialog').boundingBox())!;
	const viewport = page.viewportSize()!;
	expect(box.y).toBeLessThan(viewport.height * 0.2);
	// Centred across the page.
	expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2);

	// A click inside does not close it.
	await search(page).click();
	await expect(search(page)).toBeVisible();

	await page.mouse.click(5, viewport.height - 5);
	await expect(search(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});

test('the commands list starts with the recent documents, above the recently used commands', async ({ page }) => {
	for (const text of ['scratch', 'old post']) {
		await page.keyboard.press('ControlOrMeta+O');
		await search(page).fill(text);
		await expect(options(page)).toHaveCount(1);
		await page.keyboard.press('Enter');
		await expect(search(page)).toHaveCount(0);
	}
	// A command that leaves the document clean, so opening another one does not ask.
	await runCommand(page, 'Toggle dark mode');
	await remembered(page);

	await page.keyboard.press('ControlOrMeta+Shift+P');
	const headings = page.getByRole('group');
	const names = ['Recent documents', 'Recently used', 'Markdown', 'Documents', 'Insert', 'Other commands'];
	await expect(headings).toHaveCount(names.length);
	for (const [index, name] of names.entries()) await expect(headings.nth(index)).toHaveAccessibleName(name);
	// The open document is not listed, the other one is.
	await expect(headings.nth(0).getByRole('option')).toHaveCount(1);
	await expect(headings.nth(0).getByRole('option')).toContainText('notes/scratch');

	// Choosing it opens the document.
	await headings.nth(0).getByRole('option').click();
	await expect(page).toHaveTitle('scratch — Gewrit');
});

// Windows high contrast mode draws a transparent border too, so the colours have to tell the active row apart.
for (const colorScheme of ['light', 'dark'] as const) {
	test(`only the active row has a visible border with forced colours, ${colorScheme}`, async ({ page }) => {
		await page.emulateMedia({ forcedColors: 'active', colorScheme });
		await page.goto('/');
		await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
		await page.keyboard.press('ControlOrMeta+Shift+P');
		const rows = page.getByRole('option');
		await expect(rows.nth(1)).toBeVisible();
		const border = (index: number) => rows.nth(index).evaluate((row) => getComputedStyle(row).borderTopColor);
		const canvas = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.color = 'Canvas';
			document.body.append(probe);
			return getComputedStyle(probe).color;
		});
		expect(await border(1)).toBe(canvas);
		expect(await border(0)).not.toBe(canvas);
	});
}
