import { expect, test } from '@playwright/test';
import { openApp, SHELL_PACKAGE } from './packages.ts';

// A fixture package (loaded from another origin) fills every region of the shell.
test.beforeEach(async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE]);
});

test('the toolbar and the editor render from registered manifests', async ({ page }) => {
	const buttons = page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button');
	// The palette button has an icon and no text.
	await expect(buttons).toHaveCount(3);
	await expect(buttons.filter({ hasText: /\S/ })).toHaveText(['Dialog', 'Toast']);
	await expect(page.getByRole('textbox', { name: 'Fixture editor' })).toBeVisible();
});

test('modals stack, and Escape closes the top one', async ({ page }) => {
	await page.getByRole('button', { name: 'Dialog' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page.getByRole('dialog')).toContainText('A dialog');

	await page.getByRole('button', { name: 'Open another dialog' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(2);

	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page.getByRole('dialog')).toContainText('A dialog');

	await page.getByRole('button', { name: 'Close' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a toast appears in the live region and closes by itself', async ({ page }) => {
	await page.getByRole('button', { name: 'Toast' }).click();
	const region = page.locator('gw-notification-host [aria-live="polite"]');
	await expect(region).toContainText('A toast');
	await expect(region).not.toContainText('A toast', { timeout: 6000 });
});
