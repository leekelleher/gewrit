import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { openApp } from './packages.ts';

// The commands of the text-transform package, which the default app does not load.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

test.beforeEach(async ({ page }) => {
	await openApp(page, ['packages/text.js', 'packages/text-transform.js']);
	await expect(editor(page)).toBeFocused();
});

test('sorts and encodes the text, and decodes it', async ({ page }) => {
	await editor(page).fill('pear\napple\nfig');
	await runCommand(page, 'Sort lines');
	await expect(editor(page)).toHaveValue('apple\nfig\npear');
	await runCommand(page, 'Encode to Base64');
	await expect(editor(page)).toHaveValue('YXBwbGUKZmlnCnBlYXI=');
	await runCommand(page, 'Decode from Base64');
	await expect(editor(page)).toHaveValue('apple\nfig\npear');
});

test('text that is not Base64 stays as it is, and the user is told', async ({ page }) => {
	await editor(page).fill('not base64!');
	await runCommand(page, 'Decode from Base64');
	await expect(page.locator('gw-notification-host [aria-live="polite"]')).toContainText(
		'This is not valid Base64 text.',
	);
	await expect(editor(page)).toHaveValue('not base64!');
});

test('the shortcuts change the case of the selection, and one undo takes a change back', async ({ page }) => {
	await editor(page).fill('Fig');
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('ControlOrMeta+Shift+U');
	await expect(editor(page)).toHaveValue('FIG');
	// The text stays selected, so the next command takes it.
	await page.keyboard.press('ControlOrMeta+u');
	await expect(editor(page)).toHaveValue('fig');
	await page.keyboard.press('ControlOrMeta+z');
	await expect(editor(page)).toHaveValue('FIG');
});
