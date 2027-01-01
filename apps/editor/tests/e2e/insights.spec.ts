import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const dialog = (page: Page) => page.getByRole('dialog');

test('the palette lists the enabled extensions by package, and Escape gives the focus back', async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();

	await runCommand(page, 'Enabled extensions');
	const markdown = dialog(page).getByRole('list', { name: /^Markdown \(\d+\)$/ });
	await expect(markdown).toContainText('Gw.Command.Markdown.Bold');
	await expect(dialog(page).getByRole('list', { name: /^Core / })).toContainText('Gw.Command.Palette.Commands');
	await expect(dialog(page).getByRole('list', { name: /^Forms / })).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});
