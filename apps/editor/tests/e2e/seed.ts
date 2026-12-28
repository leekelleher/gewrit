import type { Page } from '@playwright/test';
import { documents } from '@gewrit/test-utils/documents';

/**
 * Put the documents of `@gewrit/test-utils` in the browser storage, the way `storage-local` keeps them. A key that is
 * there already stays as it is, so a reload does not undo a save. Call it before `page.goto()`.
 */
export async function seedDocuments(page: Page): Promise<void> {
	await page.addInitScript((seed) => {
		for (const [collection, docs] of Object.entries(seed)) {
			for (const [id, text] of Object.entries(docs)) {
				const key = `gewrit:local:${collection}/${id}`;
				if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({ text, version: 1 }));
			}
		}
	}, documents);
}

/** The ids of the stored documents of a collection. */
export function storedIds(page: Page, collection: string): Promise<string[]> {
	return page.evaluate((prefix) => {
		return Object.keys(localStorage)
			.filter((key) => key.startsWith(prefix))
			.map((key) => key.slice(prefix.length))
			.sort();
	}, `gewrit:local:${collection}/`);
}
