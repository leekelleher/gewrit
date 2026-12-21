import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { GREETER_PACKAGE, openApp, SHELL_PACKAGE } from './packages.ts';
import { openDrawer } from './commands.ts';

// The exit test of package settings and entry points: a package loaded from a URL declares a setting and an
// entry point. The entry point adds a command and a toolbar button, and the command reads the setting.
const toast = (page: Page) => page.locator('gw-notification-host [aria-live="polite"]');
const greet = (page: Page) =>
	page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Greet by name' });

test('an entry point adds a toolbar button, and the command uses the default of the setting', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, GREETER_PACKAGE]);
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, world!');
});

test('the value of the site, from gewrit.config.json, replaces the default', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, GREETER_PACKAGE], { 'greeter.name': 'Ada' });
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, Ada!');
});

test('the value of the user wins over the value of the site', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('gewrit:settings', JSON.stringify({ 'greeter.name': 'Grace' })));
	await openApp(page, [SHELL_PACKAGE, GREETER_PACKAGE], { 'greeter.name': 'Ada' });
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, Grace!');
});

test('storage-local reads its collections from the site settings', async ({ page }) => {
	await openApp(page, ['packages/textarea.js', 'packages/storage-local.js', 'packages/document-browser.js'], {
		'storage-local.collections': 'drafts, ideas',
	});
	await openDrawer(page);
	await expect(page.getByRole('combobox', { name: 'Collection' }).getByRole('option')).toHaveText(['drafts', 'ideas']);
});
