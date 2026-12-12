import { expect, test } from '@playwright/test';
import { openApp, SHELL_PACKAGE } from './packages.ts';

// A fixture package (loaded from another origin) fills every region of the shell.
test.beforeEach(async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE]);
});

test('the toolbar and the editor render from registered manifests', async ({ page }) => {
	const buttons = page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button');
	await expect(buttons).toHaveText(['Dialog', 'Drawer', 'Panel', 'Toast']);
	await expect(page.getByRole('textbox', { name: 'Fixture editor' })).toBeVisible();
});

test('modals stack, and Escape closes the top one', async ({ page }) => {
	await page.getByRole('button', { name: 'Drawer' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page.getByRole('dialog')).toContainText('A drawer');

	await page.getByRole('button', { name: 'Open another dialog' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(2);

	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page.getByRole('dialog')).toContainText('A drawer');

	await page.getByRole('button', { name: 'Close' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a panel docks on the right and the editor shrinks beside it', async ({ page }) => {
	const editor = page.getByRole('textbox', { name: 'Fixture editor' });
	const before = (await editor.boundingBox())!.width;

	await page.getByRole('button', { name: 'Panel' }).click();
	await expect(page.getByRole('complementary', { name: 'Panel' })).toContainText('A panel');
	await expect(editor).toBeEnabled();
	expect((await editor.boundingBox())!.width).toBeLessThan(before);

	// The toolbar button toggles the panel.
	await page.getByRole('button', { name: 'Panel' }).click();
	await expect(page.getByRole('complementary', { name: 'Panel' })).toHaveCount(0);
});

test('a toast appears in the live region and closes by itself', async ({ page }) => {
	await page.getByRole('button', { name: 'Toast' }).click();
	const region = page.locator('gw-notification-host [aria-live="polite"]');
	await expect(region).toContainText('A toast');
	await expect(region).not.toContainText('A toast', { timeout: 6000 });
});
