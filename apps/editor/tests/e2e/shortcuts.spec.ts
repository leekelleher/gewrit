import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const dialog = (page: Page) => page.getByRole('dialog');
const row = (page: Page, label: string) => dialog(page).getByRole('listitem').filter({ hasText: label });

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('Mod+K Mod+S lists the keyboard shortcuts, and Escape gives the focus back to the editor', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(row(page, 'Bold')).toContainText(/(Ctrl|Cmd)\+B/);
	await expect(row(page, 'Command palette')).toContainText('F1');
	await expect(dialog(page).getByRole('list', { name: 'Markdown' })).toContainText('Bold');
	await expect(dialog(page).getByRole('group', { name: 'Keyboard shortcuts' })).toBeFocused();

	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});

test('the palette opens the keyboard shortcuts too', async ({ page }) => {
	await runCommand(page, 'Keyboard shortcuts');
	await expect(row(page, 'Save')).not.toHaveCount(0);

	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});
