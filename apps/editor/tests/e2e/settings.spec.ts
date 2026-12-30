import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ADVANCED_PACKAGE, openApp, SHELL_PACKAGE } from './packages.ts';
import { seedDocuments } from './seed.ts';

// The exit test of package settings and entry points: a package loaded from a URL declares a setting and an
// entry point. The entry point adds a command and a toolbar button, and the command reads the setting.
/** The status in the footer: it shows the messages of `peek()`. */
const toast = (page: Page) => page.locator('gw-status');
const greet = (page: Page) =>
	page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Greet by name' });

test('an entry point adds a toolbar button, and the command uses the default of the setting', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, world!');
});

test('the value of the site, from gewrit.config.json, replaces the default', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE], { 'advanced.name': 'Ada' });
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, Ada!');
});

test('the value of the user wins over the value of the site', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('gewrit:settings', JSON.stringify({ 'advanced.name': 'Grace' })));
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE], { 'advanced.name': 'Ada' });
	await greet(page).click();
	await expect(toast(page)).toContainText('Hello, Grace!');
});

test('storage-local reads its collections from the site settings', async ({ page }) => {
	// A document in a collection of the site, and one in a collection that is not.
	await seedDocuments(page, { ideas: { first: 'A first idea' }, blog: { other: 'Not listed' } });
	await openApp(page, ['packages/text.js', 'packages/storage-local.js', 'packages/documents.js'], {
		'storage-local.collections': 'drafts, ideas',
	});
	await page.keyboard.press('ControlOrMeta+O');
	await expect(page.getByRole('option')).toHaveCount(1);
	await expect(page.getByRole('option')).toContainText('ideas/first');
});

test('a palette source of the package gives rows under its own prefix', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	await page.keyboard.press('ControlOrMeta+Shift+P');
	await page.getByRole('combobox').fill('@gra');
	await expect(page.getByRole('option')).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(toast(page)).toContainText('Hello, Grace!');
});
