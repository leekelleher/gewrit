import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { ACCESSIBILITY_CHECK_PACKAGE, openApp } from './packages.ts';
import { seedDocuments } from './seed.ts';

const PACKAGES = ['text', 'markdown', 'storage-local', 'documents', 'accessibility'].map(
	(name) => `./packages/${name}.js`,
);

// "Check accessibility": it finds problems in the text, and selects the one that is chosen.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Accessibility check' });
const selected = (page: Page) =>
	editor(page).evaluate((area: HTMLTextAreaElement) => area.value.slice(area.selectionStart, area.selectionEnd));

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('finds each kind of problem, choosing one selects it, and the list follows the text', async ({ page }) => {
	await editor(page).fill('### Skipped\n![](/x.png)\n[here](/a) [](/b)');
	await runCommand(page, 'Check accessibility');
	await expect(panel(page).getByRole('listitem')).toHaveText([
		/heading level is skipped/,
		/no alt text/,
		/vague/,
		/has no text/,
	]);
	await panel(page)
		.getByRole('button', { name: /no alt text/ })
		.click();
	await expect(editor(page)).toBeFocused();
	expect(await selected(page)).toBe('![](/x.png)');
	// Writing in the selection repairs it, and the list follows.
	await page.keyboard.type('![cow](/x.png)');
	await expect(panel(page).getByRole('listitem')).toHaveCount(3);
});

test('scrolls a long document to the problem that is chosen', async ({ page }) => {
	await editor(page).fill(`${'A line of text.\n'.repeat(300)}![](/x.png)\n${'More text.\n'.repeat(300)}`);
	await editor(page).evaluate((area: HTMLTextAreaElement) => area.setSelectionRange(0, 0));
	await runCommand(page, 'Check accessibility');
	await panel(page)
		.getByRole('button', { name: /no alt text/ })
		.click();
	await expect(editor(page)).toBeFocused();
	// Line 301 of the text is in view: the textarea grows with its text, and the workspace scrolls.
	await expect
		.poll(() =>
			editor(page).evaluate((area: HTMLTextAreaElement) => {
				const line = parseFloat(getComputedStyle(area).lineHeight);
				const inArea = parseFloat(getComputedStyle(area).paddingTop) + 300 * line - area.scrollTop;
				const y = area.getBoundingClientRect().top + inArea;
				return y >= 0 && y + line <= window.innerHeight && inArea >= 0 && inArea + line <= area.clientHeight;
			}),
		)
		.toBe(true);
});

test('a check of a package loaded from a URL reports a bold line, and selects it', async ({ page }) => {
	await openApp(page, [...PACKAGES, ACCESSIBILITY_CHECK_PACKAGE]);
	await expect(editor(page)).toBeFocused();
	await editor(page).fill('**Not a heading**\n\nSome **bold** words.\n\nA paragraph\n**with a bold line**\nin it.');
	await runCommand(page, 'Check accessibility');
	await expect(panel(page).getByRole('listitem')).toHaveText([/Line 1: A bold line is used as a heading/]);
	await panel(page)
		.getByRole('button', { name: /bold line/ })
		.click();
	expect(await selected(page)).toBe('**Not a heading**');
});
