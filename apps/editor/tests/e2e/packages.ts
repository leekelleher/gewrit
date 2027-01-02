import type { Page } from '@playwright/test';

/** Where the fixture server (tests/e2e/serve-fixtures.ts) serves extension packages: another origin than the app. */
export const FIXTURES = 'http://localhost:4174';
export const SHELL_PACKAGE = `${FIXTURES}/fixtures/shell-package.js`;
export const BASIC_PACKAGE = `${FIXTURES}/examples/basic/index.js`;
export const ADVANCED_PACKAGE = `${FIXTURES}/examples/advanced/index.js`;
export const CONTENT_TYPES_PACKAGE = `${FIXTURES}/examples/content-types/index.js`;
export const ACCESSIBILITY_CHECK_PACKAGE = `${FIXTURES}/examples/accessibility-check/index.js`;
export const DEMO_PACKAGE = `${FIXTURES}/examples/demo/index.js`;

/**
 * Open the app with these extension packages (and the values of the site) in its config, and wait until boot is done.
 */
export async function openApp(
	page: Page,
	packages: string[],
	settings: Record<string, string | number | boolean> = {},
): Promise<void> {
	await page.route('**/gewrit.config.json', (route) => route.fulfill({ json: { packages, settings } }));
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
}
