import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';

// The commands of the utilities package, run through the command palette.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('inserts text, and returns the focus to the editor', async ({ page }) => {
	await runCommand(page, 'Insert UUID');
	await expect(editor(page)).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	await expect(editor(page)).toBeFocused();

	await runCommand(page, 'Insert date and time');
	await expect(editor(page)).toHaveValue(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

test('sorts and encodes the text, decodes it, and inserts a password', async ({ page }) => {
	await editor(page).fill('pear\napple\nfig');
	await runCommand(page, 'Sort lines');
	await expect(editor(page)).toHaveValue('apple\nfig\npear');
	await runCommand(page, 'Encode to Base64');
	await expect(editor(page)).toHaveValue('YXBwbGUKZmlnCnBlYXI=');
	await runCommand(page, 'Decode from Base64');
	await expect(editor(page)).toHaveValue('apple\nfig\npear');
	await runCommand(page, 'Insert password');
	await expect(editor(page)).toHaveValue(/^apple\nfig\npear[a-zA-Z0-9%+\-./:=@_]{12}$/);
});

test('text that is not Base64 stays as it is, and the user is told', async ({ page }) => {
	await editor(page).fill('not base64!');
	await runCommand(page, 'Decode from Base64');
	await expect(page.locator('gw-notification-host [aria-live="polite"]')).toContainText(
		'This is not valid Base64 text.',
	);
	await expect(editor(page)).toHaveValue('not base64!');
});
