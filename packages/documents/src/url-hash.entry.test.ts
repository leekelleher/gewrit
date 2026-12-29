import type { GwAppElement, GwTextInputApi, GwNotificationElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeStorage } from '@gewrit/test-utils';
import { documentsOf, fakeStorage, mountApp, settle, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { writeDraft } from './drafts.ts';
import { extensions as documents } from './extension.ts';
import { hashOf, parseHash } from './url-hash.entry.ts';

const HELLO = '2026-09-02-hello-gewrit';
const OLD = '2008-03-09-an-old-post';

let app: GwAppElement;
let storage: FakeStorage;

const resetUrl = () => history.replaceState(null, '', `${location.pathname}${location.search}`);

beforeEach(() => {
	resetUrl();
	storage = fakeStorage();
});

afterEach(async () => {
	await app?.entryPoints.stop();
	unmountApps();
	resetUrl();
});

/** Mount the app with the documents package, and run its entry points. */
async function boot(): Promise<GwTextInputApi> {
	app = await mountApp(...textarea, ...storage.extensions, ...documents);
	await app.entryPoints.start();
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	return app.textInput.current.get()!;
}

const state = () => documentsOf(app).state.get();
const statuses = () => app.notifications.statuses.get().map((entry) => entry.data.message);
const toasts = () => app.notifications.entries.get().map((entry) => entry.element as GwNotificationElement);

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
		app = await mountApp(...storage.extensions, ...documents);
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
		await documentsOf(app).open('blog', HELLO);
		expect(location.hash).toBe(`#blog/${HELLO}`);
		await documentsOf(app).open('blog', OLD);
		expect(location.hash).toBe(`#blog/${OLD}`);
		expect(history.length).toBe(before + 2);
	});

	it('does not add an entry when the open document is saved again', async () => {
		const editor = await boot();
		await documentsOf(app).open('blog', HELLO);
		const entries = history.length;
		editor.setText(`${editor.getText()}\nmore`);
		await documentsOf(app).save();
		expect(history.length).toBe(entries);
	});

	it('adds an entry with no hash for a new document, and one when it is first saved', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		documentsOf(app).newDocument('blog', 'text');
		expect(location.hash).toBe('');
		await documentsOf(app).save({ id: 'a-new-one' });
		expect(location.hash).toBe('#blog/a-new-one');
	});

	it('switches documents on Back and Forward', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		await documentsOf(app).open('blog', OLD);
		history.back();
		await vi.waitFor(() => expect(state().id).toBe(HELLO));
		expect(location.hash).toBe(`#blog/${HELLO}`);
		history.forward();
		await vi.waitFor(() => expect(state().id).toBe(OLD));
	});

	it('starts a new document when Back lands on no hash', async () => {
		const editor = await boot();
		await documentsOf(app).open('blog', HELLO);
		history.back();
		await vi.waitFor(() => expect(state().id).toBeUndefined());
		expect(editor.getText()).toBe('');
		expect(state().collection).toBe('blog');
	});

	it('switches without asking, and brings the draft back with a message', async () => {
		const editor = await boot();
		await documentsOf(app).open('blog', HELLO);
		await documentsOf(app).open('blog', OLD);
		editor.setText('changed');
		history.back();
		await vi.waitFor(() => expect(state().id).toBe(HELLO));
		expect(app.modals.entries.get()).toHaveLength(0);
		history.forward();
		await vi.waitFor(() => expect(editor.getText()).toBe('changed'));
		expect(statuses()).toContain('#doc_restored');
	});

	it('brings back the new text of the tab when Back lands on no hash', async () => {
		const editor = await boot();
		editor.setText('A new text');
		await documentsOf(app).open('blog', HELLO);
		history.back();
		await vi.waitFor(() => expect(editor.getText()).toBe('A new text'));
		expect(state().id).toBeUndefined();
	});

	it('puts the newest new text in a fresh tab, and says so', async () => {
		writeDraft('gewrit:draft:new:x', { text: 'Left behind', time: 1 });
		const editor = await boot();
		await vi.waitFor(() => expect(editor.getText()).toBe('Left behind'));
		expect(statuses()).toContain('#doc_restored');
		expect(location.hash).toBe('');
	});

	it('reports a document that cannot be opened, and puts the hash back', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		await boot();
		await documentsOf(app).open('blog', HELLO);
		location.hash = '#blog/nope';
		await vi.waitFor(() => expect(toasts()).toHaveLength(1));
		await vi.waitFor(() => expect(location.hash).toBe(`#blog/${HELLO}`));
		expect(state().id).toBe(HELLO);
		error.mockRestore();
	});

	it('puts the hash back when it makes no sense', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		location.hash = '#a/b/c';
		await vi.waitFor(() => expect(location.hash).toBe(`#blog/${HELLO}`));
		expect(state().id).toBe(HELLO);
	});

	it('does nothing when the hash is the open document', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		const entries = history.length;
		window.dispatchEvent(new HashChangeEvent('hashchange'));
		await settle();
		expect(history.length).toBe(entries);
		expect(state().id).toBe(HELLO);
	});

	it('stays when the hash comes back before the other document was read', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		storage.delay = 50;
		location.hash = `#blog/${OLD}`;
		await settle();
		location.hash = `#blog/${HELLO}`;
		await new Promise((resolve) => setTimeout(resolve, 150));
		expect(state().id).toBe(HELLO);
		expect(location.hash).toBe(`#blog/${HELLO}`);
	});

	it('does nothing while there is no engine', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		app.textInput.current.set(undefined);
		location.hash = `#blog/${OLD}`;
		await settle();
		expect(state().id).toBe(HELLO);
	});

	it('stops following the hash when the entry point ends', async () => {
		await boot();
		await documentsOf(app).open('blog', HELLO);
		await app.entryPoints.stop();
		location.hash = `#blog/${OLD}`;
		await settle();
		expect(state().id).toBe(HELLO);
	});

	it('does not start when the entry point ends while the first document loads', async () => {
		storage.delay = 50;
		location.hash = `#blog/${OLD}`;
		await boot();
		await app.entryPoints.stop();
		await vi.waitFor(() => expect(state().id).toBe(OLD));
		await documentsOf(app).open('blog', HELLO);
		expect(location.hash).toBe(`#blog/${OLD}`);
	});
});
