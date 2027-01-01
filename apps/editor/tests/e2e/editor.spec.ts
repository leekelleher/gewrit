import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	// The editor loads lazily, and takes the focus when it is ready.
	await expect(page.getByRole('textbox', { name: 'Editor' })).toBeFocused();
});

const editor = (page: import('@playwright/test').Page) => page.getByRole('textbox', { name: 'Editor' });

test('the editor has the focus, and takes text', async ({ page }) => {
	await expect(editor(page)).toBeFocused();
	await page.keyboard.type('Hello');
	await expect(editor(page)).toHaveValue('Hello');
});

test('Ctrl+B and Ctrl+I wrap the selection, and undo takes it back in one step', async ({ page }) => {
	await page.keyboard.type('word');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+B');
	await expect(editor(page)).toHaveValue('**word**');
	await page.keyboard.press('ControlOrMeta+B');
	await expect(editor(page)).toHaveValue('word');
	await page.keyboard.press('ControlOrMeta+I');
	await expect(editor(page)).toHaveValue('_word_');
	await page.keyboard.press('ControlOrMeta+Z');
	await expect(editor(page)).toHaveValue('word');
});

test('Enter continues a list', async ({ page }) => {
	await page.keyboard.type('- one');
	await page.keyboard.press('Enter');
	await page.keyboard.type('two');
	await page.keyboard.press('Enter');
	await expect(editor(page)).toHaveValue('- one\n- two\n- ');
});

test('Escape lets Shift+Tab move the focus back, and it does not unindent', async ({ page }) => {
	await page.keyboard.type('  a');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Shift+Tab');
	await expect(editor(page)).not.toBeFocused();
	await expect(editor(page)).toHaveValue('  a');
});

test('Tab indents, and Escape lets Tab move the focus on', async ({ page }) => {
	await page.keyboard.type('a');
	await page.keyboard.press('Tab');
	await expect(editor(page)).toHaveValue('a  ');
	await page.keyboard.press('Shift+Tab');
	await expect(editor(page)).toHaveValue('a  ');

	await page.keyboard.press('Escape');
	await page.keyboard.press('Tab');
	await expect(editor(page)).not.toBeFocused();
	await expect(editor(page)).toHaveValue('a  ');
});

test('Ctrl+E makes code of the selection, and a fence on an empty line', async ({ page }) => {
	await page.keyboard.type('cow');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+E');
	await expect(editor(page)).toHaveValue('`cow`');
	await page.keyboard.press('ControlOrMeta+E');
	await expect(editor(page)).toHaveValue('cow');
	await editor(page).fill('');
	await page.keyboard.press('ControlOrMeta+E');
	await page.keyboard.type('a()');
	await expect(editor(page)).toHaveValue('```\na()\n```');
});

test('Ctrl+K 8, 7 and period make a list and a quote of the selected lines', async ({ page }) => {
	await editor(page).fill('a\nb');
	await page.keyboard.press('ControlOrMeta+A');
	const chord = async (key: string) => {
		await page.keyboard.press('ControlOrMeta+K');
		await page.keyboard.press(key);
	};
	await chord('8');
	await expect(editor(page)).toHaveValue('- a\n- b');
	await chord('7');
	await expect(editor(page)).toHaveValue('1. a\n2. b');
	await chord('.');
	await expect(editor(page)).toHaveValue('> 1. a\n> 2. b');
	await chord('.');
	await chord('7');
	await expect(editor(page)).toHaveValue('a\nb');
});

test('Ctrl+K L makes a link of the selection', async ({ page }) => {
	await page.keyboard.type('cow');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('L');
	await page.keyboard.type('/cows');
	await expect(editor(page)).toHaveValue('[cow](/cows)');
});

test('a URL that is pasted over a selection makes a link, and Ctrl+Shift+V pastes it plain', async ({
	page,
	context,
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.evaluate(() => navigator.clipboard.writeText('https://example.com'));
	await page.keyboard.type('cow');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+V');
	await expect(editor(page)).toHaveValue('[cow](https://example.com)');
	await page.keyboard.press('ControlOrMeta+Z');
	await expect(editor(page)).toHaveValue('cow');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+Shift+V');
	await expect(editor(page)).toHaveValue('https://example.com');
});
