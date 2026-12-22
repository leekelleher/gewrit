import { consumeOnce } from '@gewrit/core';
import type { GwAppElement, GwHostContext, GwEditorApi, GwPaletteRow } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeStorage } from '../test-utils.ts';
import { documentsOf, FAKE_STORAGE_FAILURE, fakeStorage, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import source from './documents-source.ts';
import { documentKey, listDrafts, writeDraft } from './drafts.ts';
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

	it('starts with a group of the documents and new texts that have a draft', async () => {
		writeDraft(documentKey('notes', 'scratch'), { text: 'changed', time: 1, version: '1' });
		writeDraft('gewrit:draft:new:x', { text: '\n# My heading\nmore', time: 2 });
		writeDraft('gewrit:draft:new:y', { text: '   ', time: 0 });
		writeDraft(documentKey('blog', 'gone'), { text: 'x', time: 3, version: '1' });
		const list = await rows();
		const unsaved = list.filter((row) => row.group === '#doc_unsaved_group');
		expect(list.slice(0, unsaved.length)).toEqual(unsaved);
		expect(unsaved.map((row) => [row.label, row.detail])).toEqual([
			['gone', 'blog/gone'],
			['My heading', undefined],
			['scratch', 'notes/scratch'],
			['#doc_new', undefined],
		]);
		expect(list.filter((row) => row.detail === 'notes/scratch')).toHaveLength(1);
	});

	it('leaves the open document out of that group', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('changed');
		window.dispatchEvent(new Event('pagehide'));
		expect((await rows()).filter((row) => row.group === '#doc_unsaved_group')).toEqual([]);
	});

	it('opens a new text of that group', async () => {
		writeDraft('gewrit:draft:new:x', { text: 'Left behind', time: 1 });
		const [row] = await rows();
		await row!.run(ctx());
		expect(editor.getText()).toBe('Left behind');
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

	it('opens another document without asking, and keeps the unsaved text as a draft', async () => {
		editor.setText('Precious text');
		await (await rows())[2]!.run(ctx());
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(documentsOf(app).state.get().id).toBeDefined();
		expect(listDrafts().map((entry) => entry.draft.text)).toEqual(['Precious text']);
	});

	it('says so when a row brings a draft back', async () => {
		writeDraft(documentKey('notes', 'scratch'), { text: 'changed', time: 1, version: '1' });
		const [row] = await rows();
		await row!.run(ctx());
		expect(editor.getText()).toBe('changed');
		expect(app.notifications.statuses.get().map((entry) => entry.data.message)).toContain('#doc_restored');
	});

	it('fails when the storage does', async () => {
		storage.failing = true;
		await expect(rows()).rejects.toThrow(FAKE_STORAGE_FAILURE);
	});
});
