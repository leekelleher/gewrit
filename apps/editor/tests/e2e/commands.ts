import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Run a command by its label, through the command palette. */
export async function runCommand(page: Page, label: string): Promise<void> {
	await page.keyboard.press('ControlOrMeta+Shift+P');
	// In the dialog: a form has choices that are comboboxes too.
	const search = page.getByRole('dialog').getByRole('combobox');
	await search.fill(`>${label}`);
	await expect(page.getByRole('dialog').getByRole('option')).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(search).toHaveCount(0);
}

/** Open the document that matches the words, through the documents list of the command palette. */
export async function openDocument(page: Page, words: string): Promise<void> {
	await page.keyboard.press('ControlOrMeta+P');
	// In the dialog: a form has choices that are comboboxes too.
	const search = page.getByRole('dialog').getByRole('combobox');
	await search.fill(words);
	await expect(page.getByRole('dialog').getByRole('option')).toHaveCount(1);
	await page.keyboard.press('Enter');
	await expect(search).toHaveCount(0);
}
