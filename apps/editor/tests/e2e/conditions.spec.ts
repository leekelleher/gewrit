import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ADVANCED_PACKAGE, openApp, SHELL_PACKAGE } from './packages.ts';

// The exit test of conditions, shortcuts without focus and chords: a package loaded from a URL adds a toolbar
// button that depends on a setting, and a chord. The editor keys are covered by editor.spec.ts.
/** The status in the footer: it shows the messages of `peek()`. */
const toast = (page: Page) => page.locator('gw-status');
const footer = (page: Page) => page.locator('gw-app footer');
const toolbar = (page: Page) => page.getByRole('navigation', { name: 'Toolbar' });
const shout = (page: Page) => toolbar(page).getByRole('button', { name: 'Shout the greeting' });

test('a toolbar button with a condition shows only while its setting has the value', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	await expect(toolbar(page).getByRole('button', { name: 'Greet by name' })).toBeVisible();
	await expect(shout(page)).toHaveCount(0);
});

test('the button appears when the setting says so', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE], { 'advanced.shout': true });
	await shout(page).click();
	await expect(toast(page)).toContainText('HELLO, WORLD!');
});

test('a chord waits for its second key, and the footer says so', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	await page.keyboard.press('ControlOrMeta+K');
	await expect(footer(page)).toContainText('K pressed. Waiting for the second key.');
	await expect(toast(page)).not.toContainText('Hello');
	await page.keyboard.press('ControlOrMeta+G');
	await expect(toast(page)).toContainText('Hello, world!');
	await expect(footer(page)).not.toContainText('Waiting for the second key');
});

test('Escape ends a chord that waits', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('Escape');
	await expect(footer(page)).toHaveText('');
	await page.keyboard.press('ControlOrMeta+G');
	await expect(toast(page)).not.toContainText('Hello');
});

test('shortcuts work while nothing has the focus', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, ADVANCED_PACKAGE]);
	// A click on the footer takes the focus off the editor, and the footer cannot take it.
	await footer(page).click();
	expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('ControlOrMeta+G');
	await expect(toast(page)).toContainText('Hello, world!');
});
