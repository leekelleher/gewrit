import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DEMO_PACKAGE, openApp } from './packages.ts';
import { seedDocuments } from './seed.ts';

// The package of the GitHub Pages demo (examples/demo), with the built-in packages that it talks about.
const PACKAGES = ['text', 'storage-local', 'documents'].map((name) => `packages/${name}.js`).concat(DEMO_PACKAGE);

const openDemo = (page: Page) => openApp(page, PACKAGES, { 'storage-local.collections': 'blog, notes' });
const editor = (page: Page) => page.getByRole('textbox');
/** There is nothing to wait for when the welcome text must not show, so give it the time that it would need. */
const settle = (page: Page) => page.waitForTimeout(500);

test('a first visit shows the welcome text, which is not an unsaved change', async ({ page }) => {
	await openDemo(page);
	await expect(editor(page)).toHaveValue(/^# Welcome to Gewrit/);
	await expect(page).toHaveTitle('Gewrit');
});

test("the visitor's text comes back, not the welcome text", async ({ page }) => {
	await openDemo(page);
	await expect(editor(page)).toHaveValue(/^# Welcome/);
	await editor(page).fill('My own words');
	await page.reload();
	await expect(editor(page)).toHaveValue('My own words');
	await settle(page);
	await expect(editor(page)).toHaveValue('My own words');
});

test('the welcome text does not come back after the visitor cleared it', async ({ page }) => {
	await openDemo(page);
	await expect(editor(page)).toHaveValue(/^# Welcome/);
	await editor(page).fill('');
	await page.reload();
	await settle(page);
	await expect(editor(page)).toHaveValue('');
});

test('a browser with stored documents gets no welcome text', async ({ page }) => {
	await seedDocuments(page);
	await openDemo(page);
	await settle(page);
	await expect(editor(page)).toHaveValue('');
});

test('a link to a document gets no welcome text', async ({ page }) => {
	await page.route('**/gewrit.config.json', (route) => route.fulfill({ json: { packages: PACKAGES, settings: {} } }));
	await page.goto('/#blog/gone');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await settle(page);
	await expect(editor(page)).toHaveValue('');
});

test('a toolbar button opens the repository in a new tab, with no opener', async ({ page, context }) => {
	await context.route('https://github.com/**', (route) => route.fulfill({ body: 'repository' }));
	await openDemo(page);
	const button = page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'View on GitHub' });
	await expect(button.locator('gw-icon svg')).toBeVisible();

	const opened = context.waitForEvent('page');
	await button.click();
	const tab = await opened;
	await expect(tab).toHaveURL('https://github.com/leekelleher/gewrit');
	expect(await tab.evaluate(() => window.opener)).toBeNull();
});
