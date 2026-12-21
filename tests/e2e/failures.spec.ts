import { expect, test } from '@playwright/test';
import { HELLO_PACKAGE, openApp } from './packages.ts';

test('a broken config is said on the page', async ({ page }) => {
	await page.route('**/gewrit.config.json', (route) => route.fulfill({ body: '{ not json' }));
	await page.goto('/');
	await expect(page.getByRole('alert')).toContainText('gewrit.config.json');
});

test('a package that does not load is named, and the others work', async ({ page }) => {
	const missing = 'http://localhost:4174/examples/missing/index.js';
	await openApp(page, [missing, HELLO_PACKAGE]);
	await expect(page.locator('gw-notification-host')).toContainText(missing);
	await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
});

test('a setting that changes in one tab changes in the other', async ({ context }) => {
	const [one, two] = [await context.newPage(), await context.newPage()];
	for (const page of [one, two]) {
		await page.goto('/');
		await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	}
	await one.keyboard.press('F1');
	await one.getByRole('option', { name: /dark mode/i }).click();
	const scheme = () => document.documentElement.style.getPropertyValue('--gw-color-scheme');
	const chosen = await one.evaluate(scheme);
	expect(chosen).not.toBe('');
	await expect.poll(() => two.evaluate(scheme)).toBe(chosen);
});
