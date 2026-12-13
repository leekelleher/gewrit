import { expect, test } from '@playwright/test';

test.use({ colorScheme: 'light' });

test('the page has the chosen scheme before the app boots, so it does not flash', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('gewrit:settings', JSON.stringify({ 'theme.scheme': 'dark' })));
	// Keep the app script from running: only the HTML and its inline script are in play.
	await page.route(/\/assets\/index-.*\.js/, (route) => route.abort());
	await page.goto('/');
	const html = () =>
		page.evaluate(() => ({
			token: document.documentElement.style.getPropertyValue('--gw-color-scheme'),
			scheme: getComputedStyle(document.documentElement).colorScheme,
			background: getComputedStyle(document.documentElement).backgroundColor,
		}));
	expect(await html()).toEqual({ token: 'dark', scheme: 'dark', background: 'rgb(0, 43, 54)' });
});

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
