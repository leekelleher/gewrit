import { expect, test } from '@playwright/test';
import { openDrawer } from './commands.ts';

test('the app boots from its config and renders the empty shell', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(error.message));

	await page.goto('/');

	await expect(page.locator('gw-app').getByRole('navigation', { name: 'Toolbar' })).toBeAttached();

	// Boot is done when the config is set, which happens after the packages and the entry points.
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);

	// The storage package has the collections of the site config.
	await openDrawer(page);
	await expect(page.getByRole('combobox', { name: 'Collection' }).getByRole('option')).toHaveText(['blog', 'notes']);

	expect(errors).toEqual([]);
});
