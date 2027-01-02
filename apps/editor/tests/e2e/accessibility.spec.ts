import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

// An automated check with axe. It finds a part of the problems: a screen reader check by hand is still needed.
const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });

async function expectNoViolations(page: Page, disabled: string[] = []): Promise<void> {
	const { violations } = await new AxeBuilder({ page }).disableRules(disabled).analyze();
	expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
}

test.beforeEach(async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();
});

test('the keyboard shortcuts have no accessibility violations', async ({ page }) => {
	await page.keyboard.press('ControlOrMeta+K');
	await page.keyboard.press('ControlOrMeta+S');
	await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' }).getByRole('listitem').first()).toBeVisible();
	await expectNoViolations(page);
});

test('About Gewrit has no accessibility violations, with its packages closed or one open', async ({ page }) => {
	await runCommand(page, 'About Gewrit');
	await expect(page.getByRole('dialog', { name: 'About Gewrit' })).toBeVisible();
	const first = page.getByRole('dialog').locator('summary').first();
	await expect(first).toBeFocused();
	for (const open of [false, true]) {
		if (open) await first.click();
		await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(open ? 3 : 0);
		await expectNoViolations(page);
	}
});

for (const [name, key] of [
	['commands', 'ControlOrMeta+Shift+P'],
	['documents', 'ControlOrMeta+O'],
] as const) {
	test(`the palette with the ${name} has no accessibility violations`, async ({ page }) => {
		await page.keyboard.press(key);
		await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
		await expect(page.getByRole('option').first()).toBeVisible();
		await expectNoViolations(page);
	});
}

for (const colorScheme of ['light', 'dark'] as const) {
	test.describe(`in the ${colorScheme} scheme`, () => {
		test.use({ colorScheme });

		test('the editor has no accessibility violations', async ({ page }) => {
			await page.keyboard.type('# Title');
			// A best practice, not a WCAG criterion: the editor is one text field, and has no heading.
			await expectNoViolations(page, ['page-has-heading-one']);
		});

		test('Save as, with its error, has no accessibility violations', async ({ page }) => {
			await page.keyboard.type('Text');
			await page.keyboard.press('ControlOrMeta+S');
			const dialog = page.getByRole('dialog', { name: 'Save as' });
			await dialog.getByRole('textbox', { name: 'Filename' }).fill('not a filename');
			await dialog.getByRole('button', { name: 'Save' }).click();
			await expect(dialog.getByRole('alert')).toBeVisible();
			await expectNoViolations(page);
		});

		test('the accessibility check has no accessibility violations', async ({ page }) => {
			await page.keyboard.type('![](/x.png)');
			await runCommand(page, 'Check accessibility');
			const panel = page.getByRole('complementary', { name: 'Accessibility check' });
			await expect(panel.getByRole('listitem')).toHaveCount(1);
			await expectNoViolations(page, ['page-has-heading-one']);
		});

		test('the confirm dialog has no accessibility violations', async ({ page }) => {
			await page.keyboard.type('Text');
			await runCommand(page, 'Discard changes');
			await expect(page.getByRole('dialog', { name: 'Confirm' })).toBeVisible();
			await expectNoViolations(page);
		});
	});
}
