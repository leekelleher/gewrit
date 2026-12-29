import type { Page } from '@playwright/test';
import { documents } from '@gewrit/test-utils/documents';

// The database of `storage-local`. The functions that run in the page cannot share code, so each one opens it itself.

/**
 * Put documents in the browser storage, by default those of `@gewrit/test-utils`. A document that is there already stays
 * as it is, so a reload does not undo a save. Call it before `page.goto()`: the database is then open before the app asks
 * for it, so the app reads after the documents are written.
 */
export async function seedDocuments(page: Page, seed: Record<string, Record<string, string>> = documents) {
	await page.addInitScript((seed) => {
		const open = indexedDB.open('gewrit', 1);
		open.onupgradeneeded = () => open.result.createObjectStore('documents');
		open.onsuccess = () => {
			const store = open.result.transaction('documents', 'readwrite').objectStore('documents');
			for (const [collection, docs] of Object.entries(seed)) {
				for (const [id, text] of Object.entries(docs)) {
					// It fails for a document that is there. That must not abort the others.
					store.add({ text, version: 1 }, [collection, id]).onerror = (event) => event.preventDefault();
				}
			}
			open.result.close();
		};
	}, seed);
}

/** Replace a stored document (`<collection>/<id>`), as another program would. */
export async function storeDocument(page: Page, key: string, text: string, version: number): Promise<void> {
	await page.evaluate(
		async ({ key, entry }) => {
			await new Promise<void>((resolve) => {
				const open = indexedDB.open('gewrit', 1);
				open.onsuccess = () => {
					const transaction = open.result.transaction('documents', 'readwrite');
					transaction.objectStore('documents').put(entry, key);
					transaction.oncomplete = () => resolve();
					open.result.close();
				};
			});
		},
		{ key: key.split('/'), entry: { text, version } },
	);
}

/** The text of a stored document (`<collection>/<id>`). */
export function storedText(page: Page, key: string): Promise<string | undefined> {
	return page.evaluate((key) => {
		return new Promise<string | undefined>((resolve) => {
			const open = indexedDB.open('gewrit', 1);
			open.onsuccess = () => {
				const get = open.result.transaction('documents').objectStore('documents').get(key);
				get.onsuccess = () => resolve((get.result as { text: string } | undefined)?.text);
				open.result.close();
			};
		});
	}, key.split('/'));
}

/** The ids of the stored documents of a collection. */
export function storedIds(page: Page, collection: string): Promise<string[]> {
	return page.evaluate((collection) => {
		return new Promise<string[]>((resolve) => {
			const open = indexedDB.open('gewrit', 1);
			open.onsuccess = () => {
				const keys = open.result.transaction('documents').objectStore('documents').getAllKeys();
				keys.onsuccess = () =>
					resolve((keys.result as [string, string][]).filter(([of]) => of === collection).map(([, id]) => id));
				open.result.close();
			};
		});
	}, collection);
}
