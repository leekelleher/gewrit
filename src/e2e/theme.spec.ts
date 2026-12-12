import { expect, test } from '@playwright/test';

test.use({ colorScheme: 'light' });

test('toggles dark mode, and remembers it', async ({ page }) => {
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	const scheme = () => page.evaluate(() => getComputedStyle(document.querySelector('gw-app')!).colorScheme);

	expect(await scheme()).toBe('light dark');
	await page.getByRole('button', { name: 'Toggle dark mode' }).click();
	await expect.poll(scheme).toBe('dark');

	await page.reload();
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect.poll(scheme).toBe('dark');

	await page.getByRole('button', { name: 'Toggle dark mode' }).click();
	await expect.poll(scheme).toBe('light');
});
