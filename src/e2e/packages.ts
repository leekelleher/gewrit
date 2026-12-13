import type { Page } from '@playwright/test';

/** Where the fixture server (src/e2e/serve-fixtures.ts) serves extension packages: another origin than the app. */
export const FIXTURES = 'http://localhost:4174';
export const SHELL_PACKAGE = `${FIXTURES}/fixtures/shell-package.js`;
export const HELLO_PACKAGE = `${FIXTURES}/examples/hello/index.js`;
export const GREETER_PACKAGE = `${FIXTURES}/examples/greeter/index.js`;

/**
 * Open the app with these extension packages (and the values of the site) in its config, and wait until boot is done.
 * The config request is answered in the page, because `page.route()` cannot see requests that the
 * MSW service worker handles.
 */
export async function openApp(
	page: Page,
	packages: string[],
	settings: Record<string, string | number | boolean> = {},
): Promise<void> {
	await page.addInitScript(
		({ urls, values }) => {
			const realFetch = window.fetch;
			window.fetch = (input, init) => {
				const url = input instanceof Request ? input.url : String(input);
				if (!url.endsWith('/gewrit.config.json')) return realFetch(input, init);
				return Promise.resolve(Response.json({ packages: urls, settings: values }));
			};
		},
		{ urls: packages, values: settings },
	);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
}
