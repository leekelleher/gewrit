import { expect, test } from '@playwright/test';
import { BASIC_PACKAGE, openApp, SHELL_PACKAGE } from './packages.ts';

// The exit test of the extension API: a package loaded from a URL (another origin) adds a command,
// a toolbar button and a shortcut. The shell package only supplies an editor to focus.
/** The status in the footer: it shows the messages of `peek()`. */
const toast = (page: import('@playwright/test').Page) => page.locator('gw-status');

test('a package loaded from a URL adds a toolbar button that runs its command', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, BASIC_PACKAGE]);
	const button = page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Say hello' });
	await expect(button.locator('gw-icon svg')).toBeVisible();

	await button.click();
	await expect(toast(page)).toContainText('Hello from an extension');
});

test('the same package adds a shortcut for its command', async ({ page }) => {
	await openApp(page, [SHELL_PACKAGE, BASIC_PACKAGE]);
	await page.getByRole('textbox', { name: 'Fixture editor' }).focus();

	await page.keyboard.press('ControlOrMeta+Shift+H');
	await expect(toast(page)).toContainText('Hello from an extension');
});

test('a package that fails to load is skipped, and the others still work', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

	await openApp(page, ['http://localhost:4174/examples/missing.js', BASIC_PACKAGE]);
	await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
	expect(errors.some((text) => text.includes('missing.js'))).toBe(true);
});
