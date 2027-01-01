import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import packageJson from '../../../../package.json' with { type: 'json' };
import { runCommand } from './commands.ts';
import { seedDocuments } from './seed.ts';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Editor' });
const dialog = (page: Page) => page.getByRole('dialog');
const row = (page: Page, name: string) => dialog(page).locator('summary', { hasText: new RegExp(`^${name} \\(`) });

test('About Gewrit shows the version and the packages, and Escape gives the focus back', async ({ page }) => {
	await seedDocuments(page);
	await page.goto('/');
	await page.waitForFunction(() => document.querySelector('gw-app')?.config !== undefined);
	await expect(editor(page)).toBeFocused();

	await runCommand(page, 'About Gewrit');
	await expect(dialog(page).getByText(packageJson.version, { exact: true })).toBeVisible();

	// All the closed rows fit, and the dialog keeps its size and place when one opens.
	const list = dialog(page).locator('#list');
	const overflow = () => list.evaluate((element) => element.scrollHeight - element.clientHeight);
	await expect(row(page, 'Core')).toBeVisible();
	expect(await overflow()).toBeLessThanOrEqual(0);
	const box = await dialog(page).boundingBox();

	await row(page, 'Core').click();
	await expect(dialog(page).getByText('Gw.Command.Palette.Commands', { exact: true })).toBeAttached();
	await expect(row(page, 'Core')).toBeInViewport();
	await row(page, 'Markdown').click();
	await expect(dialog(page).getByText('Gw.Command.Markdown.Bold', { exact: true })).toBeInViewport();
	await expect(row(page, 'Markdown')).toBeInViewport();
	await expect(dialog(page).getByText('Gw.Command.Palette.Commands', { exact: true })).toBeHidden();
	expect(await dialog(page).boundingBox()).toEqual(box);

	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(editor(page)).toBeFocused();
});
