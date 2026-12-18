import type { GwAppElement, GwEditorApi, GwNotificationElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServerApi, mountApp, settle, unmountApps } from '../test-utils.ts';
import { extensions as storageHttp } from '../storage-http/index.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as documentBrowser } from './index.ts';
import { hashOf, parseHash } from './url-hash.entry.ts';

const HELLO = '2026-09-02-hello-gewrit';
const OLD = '2008-03-09-an-old-post';

let app: GwAppElement;
let server: ReturnType<typeof mockServerApi>;

const resetUrl = () => history.replaceState(null, '', `${location.pathname}${location.search}`);

beforeEach(() => {
	resetUrl();
	server = mockServerApi();
});

afterEach(async () => {
	await app?.entryPoints.stop();
	unmountApps();
	server.restore();
	resetUrl();
});

/** Mount the app with the document browser, and run its entry points. */
async function boot(): Promise<GwEditorApi> {
	app = await mountApp(...textarea, ...storageHttp, ...documentBrowser);
	await app.entryPoints.start();
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	return app.editor.current.get()!;
}

const state = () => app.documents.state.get();
const toasts = () => app.notifications.entries.get().map((entry) => entry.element as GwNotificationElement);

/** Press the button of the confirm modal that is open. */
async function answerConfirm(button: 'confirm' | 'cancel') {
	const confirm = await vi.waitFor(() => {
		const entry = app.modals.entries.get().find((e) => e.element.localName === 'gw-confirm-modal');
		expect(entry).toBeDefined();
		return entry!.element;
	});
	await vi.waitFor(() => expect(confirm.shadowRoot!.querySelector(`button.${button}`)).not.toBeNull());
	confirm.shadowRoot!.querySelector<HTMLElement>(`button.${button}`)!.click();
}

describe('parseHash', () => {
	it('reads the collection and the id', () => {
		expect(parseHash('#blog/2026-12-18-hello')).toEqual({ kind: 'open', collection: 'blog', id: '2026-12-18-hello' });
		expect(parseHash('#my%20notes/a%2Fb')).toEqual({ kind: 'open', collection: 'my notes', id: 'a/b' });
	});

	it('takes no hash for a new document', () => {
		expect(parseHash('')).toEqual({ kind: 'new' });
		expect(parseHash('#')).toEqual({ kind: 'new' });
	});

	it('rejects anything else', () => {
		for (const hash of ['#blog', '#/id', '#blog/', '#a/b/c', '#%E0%A4%A/b']) {
			expect(parseHash(hash)).toEqual({ kind: 'invalid' });
		}
	});
});

describe('hashOf', () => {
	it('writes a saved document, with each part encoded', () => {
		expect(hashOf({ collection: 'my notes', id: 'a/b', baseline: '' })).toBe('#my%20notes/a%2Fb');
	});

	it('writes nothing for a new document', () => {
		expect(hashOf({ collection: 'blog', baseline: '' })).toBe('');
		expect(hashOf({ baseline: '' })).toBe('');
	});
});

describe('the URL hash', () => {
	it('opens the document that a link names', async () => {
		location.hash = `#blog/${OLD}`;
		const editor = await boot();
		await vi.waitFor(() => expect(editor.getText()).toContain('An old post'));
		expect(state()).toMatchObject({ collection: 'blog', id: OLD });
		expect(location.hash).toBe(`#blog/${OLD}`);
	});

	it('waits for the engine before it opens the document', async () => {
		location.hash = `#blog/${OLD}`;
		app = await mountApp(...storageHttp, ...documentBrowser);
		await app.entryPoints.start();
		await settle();
		expect(state().id).toBeUndefined();
		app.registry.registerMany(textarea);
		await vi.waitFor(() => expect(state()).toMatchObject({ collection: 'blog', id: OLD }));
	});

	it('says so when the document does not exist, and clears the hash', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		location.hash = '#blog/nope';
		await boot();
		await vi.waitFor(() => expect(toasts()).toHaveLength(1));
		await vi.waitFor(() => expect(location.hash).toBe(''));
		expect(state().id).toBeUndefined();
		error.mockRestore();
	});

	it('adds a history entry for each document that opens', async () => {
		await boot();
		const before = history.length;
		await app.documents.open('blog', HELLO);
		expect(location.hash).toBe(`#blog/${HELLO}`);
		await app.documents.open('blog', OLD);
		expect(location.hash).toBe(`#blog/${OLD}`);
		expect(history.length).toBe(before + 2);
	});

	it('does not add an entry when the open document is saved again', async () => {
		const editor = await boot();
		await app.documents.open('blog', HELLO);
		const entries = history.length;
		editor.setText(`${editor.getText()}\nmore`);
		await app.documents.save();
		expect(history.length).toBe(entries);
	});

	it('adds an entry with no hash for a new document, and one when it is first saved', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		app.documents.newDocument('blog', 'text');
		expect(location.hash).toBe('');
		await app.documents.save({ id: 'a-new-one' });
		expect(location.hash).toBe('#blog/a-new-one');
	});

	it('switches documents on Back and Forward', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		await app.documents.open('blog', OLD);
		history.back();
		await vi.waitFor(() => expect(state().id).toBe(HELLO));
		expect(location.hash).toBe(`#blog/${HELLO}`);
		history.forward();
		await vi.waitFor(() => expect(state().id).toBe(OLD));
	});

	it('starts a new document when Back lands on no hash', async () => {
		const editor = await boot();
		await app.documents.open('blog', HELLO);
		history.back();
		await vi.waitFor(() => expect(state().id).toBeUndefined());
		expect(editor.getText()).toContain('title: ');
		expect(state().collection).toBe('blog');
	});

	it('asks before it drops unsaved changes, and goes on when the user agrees', async () => {
		const editor = await boot();
		await app.documents.open('blog', HELLO);
		await app.documents.open('blog', OLD);
		editor.setText('changed');
		history.back();
		await answerConfirm('confirm');
		await vi.waitFor(() => expect(state().id).toBe(HELLO));
		expect(editor.getText()).not.toBe('changed');
	});

	it('keeps the document and puts the hash back when the user cancels', async () => {
		const editor = await boot();
		await app.documents.open('blog', HELLO);
		await app.documents.open('blog', OLD);
		editor.setText('changed');
		history.back();
		await answerConfirm('cancel');
		await vi.waitFor(() => expect(location.hash).toBe(`#blog/${OLD}`));
		expect(state().id).toBe(OLD);
		expect(editor.getText()).toBe('changed');
	});

	it('reports a document that cannot be opened, and puts the hash back', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		await boot();
		await app.documents.open('blog', HELLO);
		location.hash = '#blog/nope';
		await vi.waitFor(() => expect(toasts()).toHaveLength(1));
		await vi.waitFor(() => expect(location.hash).toBe(`#blog/${HELLO}`));
		expect(state().id).toBe(HELLO);
		error.mockRestore();
	});

	it('puts the hash back when it makes no sense', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		location.hash = '#a/b/c';
		await vi.waitFor(() => expect(location.hash).toBe(`#blog/${HELLO}`));
		expect(state().id).toBe(HELLO);
	});

	it('does nothing when the hash is the open document', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		const entries = history.length;
		window.dispatchEvent(new HashChangeEvent('hashchange'));
		await settle();
		expect(history.length).toBe(entries);
		expect(state().id).toBe(HELLO);
	});

	it('does nothing while there is no engine', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		app.editor.current.set(undefined);
		location.hash = `#blog/${OLD}`;
		await settle();
		expect(state().id).toBe(HELLO);
	});

	it('stops following the hash when the entry point ends', async () => {
		await boot();
		await app.documents.open('blog', HELLO);
		await app.entryPoints.stop();
		location.hash = `#blog/${OLD}`;
		await settle();
		expect(state().id).toBe(HELLO);
	});

	it('does not start when the entry point ends while the first document loads', async () => {
		const real = window.fetch;
		window.fetch = async (...args) => {
			await new Promise((resolve) => setTimeout(resolve, 50));
			return real(...args);
		};
		location.hash = `#blog/${OLD}`;
		await boot();
		await app.entryPoints.stop();
		await vi.waitFor(() => expect(state().id).toBe(OLD));
		await app.documents.open('blog', HELLO);
		expect(location.hash).toBe(`#blog/${OLD}`);
	});
});
