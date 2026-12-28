import { expect, test } from '@playwright/test';
import { seedDocuments } from './seed.ts';

test('the app boots from its config and renders the empty shell', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(error.message));

	await seedDocuments(page);
	await page.goto('/');

	await expect(page.locator('gw-app').getByRole('navigation', { name: 'Toolbar' })).toBeAttached();

	// Boot is done when the config is set, which happens after the packages and the entry points.
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);

	// The storage package has the collections of the site config, and the palette lists their documents.
	await page.keyboard.press('ControlOrMeta+P');
	const details = page.getByRole('option').locator('small');
	await expect(details).toHaveCount(4);
	const texts = await details.allTextContents();
	expect(new Set(texts.map((text) => text.split('/')[0]))).toEqual(new Set(['blog', 'notes']));

	expect(errors).toEqual([]);
});
