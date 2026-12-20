import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The exit test of Phase 9: a toolbar button opens a menu, and its entries run the commands of the utilities package.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Panel' });
const toolbarButton = (page: Page) =>
	page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Menu' });

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('the toolbar button opens the menu with its entries and their shortcuts, and closes it', async ({ page }) => {
	await toolbarButton(page).click();
	await expect(panel(page).getByRole('button', { name: /^Insert date and time (Ctrl|Cmd)\+K D$/ })).toBeVisible();
	await expect(panel(page).getByRole('button', { name: /^Insert UUID (Ctrl|Cmd)\+K U$/ })).toBeVisible();
	await toolbarButton(page).click();
	await expect(panel(page)).toHaveCount(0);
});

test('an entry inserts text, keeps the menu open and returns the focus to the editor', async ({ page }) => {
	await toolbarButton(page).click();
	await panel(page)
		.getByRole('button', { name: /^Insert UUID/ })
		.click();
	await expect(editor(page)).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
	await expect(editor(page)).toBeFocused();
	await expect(panel(page)).toBeVisible();

	await panel(page)
		.getByRole('button', { name: /^Insert date and time/ })
		.click();
	await expect(editor(page)).toHaveValue(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

test('the close button closes the menu', async ({ page }) => {
	await toolbarButton(page).click();
	await panel(page).getByRole('button', { name: 'Close' }).click();
	await expect(panel(page)).toHaveCount(0);
});
