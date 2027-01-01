import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

// An automated check with axe. It finds a part of the problems: a screen reader check by hand is still needed.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('the keyboard shortcuts have no accessibility violations', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByRole('dialog').getByRole('listitem').first()).toBeVisible();
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
});

test('About Gewrit has no accessibility violations, with its packages closed or one open', async ({ page }) => {
	await runCommand(page, 'About Gewrit');
	const first = page.getByRole('dialog').locator('summary').first();
	await expect(first).toBeFocused();
	for (const open of [false, true]) {
		if (open) await first.click();
		await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(open ? 3 : 0);
		const { violations } = await new AxeBuilder({ page }).analyze();
		expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
	}
});

for (const [name, key] of [
	['commands', 'ControlOrMeta+Shift+P'],
	['documents', 'ControlOrMeta+O'],
] as const) {
	test(`the palette with the ${name} has no accessibility violations`, async ({ page }) => {
		await page.keyboard.press(key);
		await expect(page.getByRole('option').first()).toBeVisible();
		const { violations } = await new AxeBuilder({ page }).analyze();
		expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
	});
}
