import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { GREETER_PACKAGE, openApp, SHELL_PACKAGE } from './packages.ts';

// The exit test of package settings and entry points: a package loaded from a URL declares a setting and an
// entry point. The entry point adds a command and a toolbar button, and the command reads the setting.
/** The status in the footer: it shows the messages of `peek()`. */
const toast = (page: Page) => page.locator('gw-status');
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
	// A document in a collection of the site, and one in a collection that is not.
	await page.addInitScript(() => {
		localStorage.setItem('gewrit:local:ideas/first', JSON.stringify({ text: 'A first idea', version: 1 }));
		localStorage.setItem('gewrit:local:blog/other', JSON.stringify({ text: 'Not listed', version: 1 }));
	});
	await openApp(page, ['packages/textarea.js', 'packages/storage-local.js', 'packages/documents.js'], {
		'storage-local.collections': 'drafts, ideas',
	});
	await page.keyboard.press('ControlOrMeta+P');
	await expect(page.getByRole('option')).toHaveCount(1);
	await expect(page.getByRole('option')).toContainText('ideas/first');
});

test('a palette source of the package gives rows under its own prefix', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, GREETER_PACKAGE]);
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await page.getByRole('combobox').fill('@gra');
	await expect(page.getByRole('option')).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(toast(page)).toContainText('Hello, Grace!');
});
