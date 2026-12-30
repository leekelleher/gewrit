import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';

// The commands of the text-insert package, run through the command palette.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('inserts text, and returns the focus to the editor', async ({ page }) => {
	await runCommand(page, 'Insert generated UUID (GUID)');
	await expect(editor(page)).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	await expect(editor(page)).toBeFocused();

	await runCommand(page, 'Insert current date and time');
	await expect(editor(page)).toHaveValue(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);

	await editor(page).fill('');
	await runCommand(page, 'Insert random password');
	await expect(editor(page)).toHaveValue(/^[a-zA-Z0-9%+\-./:=@_]{12}$/);
});

test('the default app has no commands that transform text', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('group', { name: 'Insert' }).getByRole('option')).toHaveCount(4);
	await dialog.getByRole('combobox').fill('>sort lines');
	await expect(dialog.getByRole('option')).toHaveCount(0);
});
