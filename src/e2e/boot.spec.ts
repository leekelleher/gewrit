import { expect, test } from '@playwright/test';

test('the app boots with the mock API and renders the empty shell', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(error.message));

	await page.goto('/');

	await expect(page.locator('gw-app').getByRole('navigation', { name: 'Toolbar' })).toBeAttached();

	// Boot is done when the config is loaded, which happens after the mock worker has started.
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);

	// The mock service worker answers the API.
	const collections = await page.evaluate(async () => (await fetch('/api/collections')).json());
	expect(collections).toEqual([
		{ id: 'blog', label: 'Blog' },
		{ id: 'notes', label: 'Notes' },
	]);

	expect(errors).toEqual([]);
});
