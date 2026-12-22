import { consumeOnce } from '@gewrit/core';
import type { GwAppElement, GwHostContext, GwEditorApi, GwPaletteRow } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeStorage } from '../test-utils.ts';
import { documentsOf, FAKE_STORAGE_FAILURE, fakeStorage, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import source from './documents-source.ts';
import { extensions as documents } from './index.ts';
import { RECENT_KEY } from './recent.ts';

let app: GwAppElement;
let editor: GwEditorApi;
let storage: FakeStorage;

beforeEach(async () => {
	localStorage.removeItem(RECENT_KEY);
	storage = fakeStorage();
	app = await mountApp(...textarea, ...storage.extensions, ...documents);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem(RECENT_KEY);
});

const ctx = (): GwHostContext => ({
	host: editor.element,
	consume: (context) => consumeOnce(editor.element, context),
});
const rows = (): Promise<readonly GwPaletteRow[]> => source.rows(ctx());
const details = async () => (await rows()).map((row) => row.detail);
const recent = (...ids: [string, string][]) =>
	localStorage.setItem(RECENT_KEY, JSON.stringify(ids.map(([collection, id]) => ({ collection, id }))));

describe('the documents source', () => {
	it('lists every document of every collection, with its title and where it is', async () => {
		const list = await rows();
		expect(list.map((row) => [row.label, row.detail])).toEqual([
			['Hello, Gewrit', 'blog/2026-09-02-hello-gewrit'],
			['2025-01-15-no-title', 'blog/2025-01-15-no-title'],
			['An old post', 'blog/2008-03-09-an-old-post'],
			['scratch', 'notes/scratch'],
		]);
		expect(list.every((row) => row.icon === 'file')).toBe(true);
	});

	it('puts the recent documents first, newest first', async () => {
		recent(['notes', 'scratch'], ['blog', '2008-03-09-an-old-post']);
		expect(await details()).toEqual([
			'notes/scratch',
			'blog/2008-03-09-an-old-post',
			'blog/2026-09-02-hello-gewrit',
			'blog/2025-01-15-no-title',
		]);
	});

	it('leaves out recent documents that are gone, and the one that is open', async () => {
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		recent(['blog', 'deleted'], ['nowhere', 'scratch'], ['blog', '2008-03-09-an-old-post'], ['notes', 'scratch']);
		expect(await details()).toEqual([
			'notes/scratch',
			'blog/2026-09-02-hello-gewrit',
			'blog/2025-01-15-no-title',
			'blog/2008-03-09-an-old-post',
		]);
	});

	it('opens the document of a row', async () => {
		const row = (await rows())[2]!;
		await row.run(ctx());
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'blog', id: '2008-03-09-an-old-post' });
		expect(editor.getText()).toContain('An old post');
	});

	it('tells the user when the document of a row cannot be opened, and opens nothing', async () => {
		const row = (await rows())[2]!;
		storage.failing = true;
		await row.run(ctx());
		await vi.waitFor(() => expect(app.notifications.entries.get()).toHaveLength(1));
		expect(documentsOf(app).state.get().id).toBeUndefined();
	});

	it('asks before it throws unsaved changes away, and opens nothing when the user cancels', async () => {
		editor.setText('Precious text');
		const done = (await rows())[2]!.run(ctx());
		const confirm = await vi.waitFor(() => {
			const entry = app.modals.entries.get().find((e) => e.element.localName === 'gw-confirm-modal');
			expect(entry).toBeDefined();
			return entry!.element;
		});
		await vi.waitFor(() => expect(confirm.shadowRoot!.querySelector('button.cancel')).not.toBeNull());
		confirm.shadowRoot!.querySelector<HTMLElement>('button.cancel')!.click();
		await done;
		expect(editor.getText()).toBe('Precious text');
		expect(documentsOf(app).state.get().id).toBeUndefined();
	});

	it('fails when the storage does', async () => {
		storage.failing = true;
		await expect(rows()).rejects.toThrow(FAKE_STORAGE_FAILURE);
	});
});
