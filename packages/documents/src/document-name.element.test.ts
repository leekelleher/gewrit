import type { GwAppElement, GwEditorApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeStorage } from '@gewrit/test-utils';
import { documentsOf, deepQuery, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/textarea/extension';
import { extensions as documents } from './extension.ts';
import type { GwDocumentNameElement } from './document-name.element.ts';

let app: GwAppElement;
let editor: GwEditorApi;
let storage: FakeStorage;

beforeEach(async () => {
	storage = fakeStorage();
	app = await mountApp(...textarea, ...storage.extensions, ...documents);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
});

afterEach(() => {
	unmountApps();
});

/** The item in the footer, once the slot rendered it. */
const item = () =>
	vi.waitFor(() => {
		const found = deepQuery<GwDocumentNameElement>(app.shadowRoot!.querySelector('footer')!, 'gw-document-name');
		expect(found).not.toBeNull();
		return found!;
	});

const label = (element: GwDocumentNameElement) => element.shadowRoot!.querySelector('button')?.textContent?.trim();

describe('the document name in the footer', () => {
	it('shows nothing while there is no document and no text', async () => {
		const name = await item();
		await name.updateComplete;
		expect(name.shadowRoot!.querySelector('button')).toBeNull();
	});

	it('shows the collection and the id of the open document', async () => {
		const name = await item();
		await documentsOf(app).open('blog', '2026-09-02-hello-gewrit');
		await vi.waitFor(() => expect(label(name)).toBe('blog / 2026-09-02-hello-gewrit'));
		expect(name.shadowRoot!.querySelector('[role="img"]')).toBeNull();
	});

	it('marks unsaved changes, and says what the mark means', async () => {
		const name = await item();
		await documentsOf(app).open('blog', '2026-09-02-hello-gewrit');
		editor.setText('changed');
		await vi.waitFor(() => expect(label(name)).toBe('blog / 2026-09-02-hello-gewrit ●'));
		await vi.waitFor(() =>
			expect(name.shadowRoot!.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Unsaved changes'),
		);
	});

	it('calls a new document with text "New document"', async () => {
		const name = await item();
		documentsOf(app).newDocument('blog', 'text');
		editor.setText('more text');
		// The terms load lazily.
		await vi.waitFor(() => expect(label(name)).toBe('New document ●'));
	});

	it('shows nothing outside an app', async () => {
		const element = document.createElement('gw-document-name') as GwDocumentNameElement;
		document.body.append(element);
		await element.updateComplete;
		expect(element.shadowRoot!.querySelector('button')).toBeNull();
		element.remove();
	});

	it('opens the palette for the documents when it is clicked', async () => {
		const name = await item();
		await documentsOf(app).open('blog', '2026-09-02-hello-gewrit');
		await vi.waitFor(() => expect(name.shadowRoot!.querySelector('button')).not.toBeNull());
		name.shadowRoot!.querySelector('button')!.click();
		const palettes = () => app.modals.entries.get().filter((entry) => entry.element.localName === 'gw-command-palette');
		await vi.waitFor(() => expect(palettes()).toHaveLength(1));
		expect((palettes()[0]!.element as HTMLElementTagNameMap['gw-command-palette']).mode).toBe('');
		palettes()[0]!.close();
	});
});
