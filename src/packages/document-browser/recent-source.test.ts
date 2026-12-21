import { consumeOnce } from '@gewrit/core';
import type { GwAppElement, GwCommandContext, GwEditorApi, GwPaletteRow } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeStorage } from '../test-utils.ts';
import { FAKE_STORAGE_FAILURE, fakeStorage, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as documentBrowser } from './index.ts';
import { RECENT_KEY } from './recent.ts';
import source from './recent-source.ts';

let app: GwAppElement;
let editor: GwEditorApi;
let storage: FakeStorage;

beforeEach(async () => {
	localStorage.removeItem(RECENT_KEY);
	storage = fakeStorage();
	app = await mountApp(...textarea, ...storage.extensions, ...documentBrowser);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem(RECENT_KEY);
});

const ctx = (): GwCommandContext => ({
	host: editor.element,
	consume: (context) => consumeOnce(editor.element, context),
});
const rows = (): Promise<readonly GwPaletteRow[]> => source.rows(ctx());
const recent = (...ids: [string, string][]) =>
	localStorage.setItem(RECENT_KEY, JSON.stringify(ids.map(([collection, id]) => ({ collection, id }))));

describe('the recent documents source', () => {
	it('is for the commands list, above the commands', () => {
		const manifest = documentBrowser.find((entry) => entry.alias === 'Gw.PaletteSource.Documents.Recent');
		expect(manifest).toMatchObject({ type: 'paletteSource', weight: 100, meta: { prefix: '>' } });
	});

	it('has no rows without recent documents', async () => {
		expect(await rows()).toEqual([]);
	});

	it('lists the recent documents, newest first, in one group', async () => {
		recent(['notes', 'scratch'], ['blog', '2008-03-09-an-old-post']);
		const list = await rows();
		expect(list.map((row) => [row.label, row.detail, row.group, row.translate])).toEqual([
			['scratch', 'notes/scratch', '#doc_recent', true],
			['An old post', 'blog/2008-03-09-an-old-post', '#doc_recent', true],
		]);
	});

	it('leaves out documents that are gone, and the one that is open', async () => {
		await app.documents.open('blog', '2008-03-09-an-old-post');
		recent(['blog', 'deleted'], ['nowhere', 'scratch'], ['blog', '2008-03-09-an-old-post'], ['notes', 'scratch']);
		expect((await rows()).map((row) => row.detail)).toEqual(['notes/scratch']);
	});

	it('opens the document of a row', async () => {
		recent(['blog', '2008-03-09-an-old-post']);
		await (await rows())[0]!.run(ctx());
		expect(app.documents.state.get()).toMatchObject({ collection: 'blog', id: '2008-03-09-an-old-post' });
	});

	it('fails when the storage does', async () => {
		recent(['notes', 'scratch']);
		storage.failing = true;
		await expect(rows()).rejects.toThrow(FAKE_STORAGE_FAILURE);
	});
});
