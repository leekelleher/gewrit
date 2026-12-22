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
	// The command loads and runs after the palette closed.
	await expect.poll(() => one.evaluate(scheme)).not.toBe('');
	const chosen = await one.evaluate(scheme);
	await expect.poll(() => two.evaluate(scheme)).toBe(chosen);
});

test('the app is an editor without the documents package', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	await openApp(page, ['packages/textarea.js']);
	await page.getByRole('textbox').fill('Just text');
	await page.keyboard.press('F1');
	await expect(page.getByRole('option', { name: /save document/i })).toHaveCount(0);
	expect(errors).toEqual([]);
});
