import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry, State } from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwDocumentManager } from './document-manager.ts';
import { documentKey, listDrafts, readDraft, writeDraft } from './drafts.ts';
import { GW_ANY_VERSION, GwStorageError } from './storage.ts';
import { tabChannel } from './tabs.ts';
import type { TabMessage } from './tabs.ts';
import type { GwStorageProviderApi, GwStorageProviderManifest } from './storage.ts';

/** An editor that holds text and nothing else. */
function fakeEditor(initial = ''): GwTextInputApi {
	const text = new State(initial);
	return {
		text,
		getText: () => text.get(),
		setText: (value) => text.set(value),
		getSelection: () => ({ start: 0, end: 0 }),
		setSelection: () => {},
		replaceSelection: () => {},
		focus: () => {},
		element: document.createElement('div'),
		editing: new State(true),
	};
}

function fakeProvider(): { [K in keyof GwStorageProviderApi]: ReturnType<typeof vi.fn> } {
	return {
		collections: vi.fn().mockResolvedValue([{ id: 'blog', label: 'Blog' }]),
		list: vi.fn().mockResolvedValue([{ id: 'a', title: 'A' }]),
		read: vi.fn().mockResolvedValue({ id: 'a', text: 'Text of a', version: 'v1' }),
		create: vi.fn().mockResolvedValue({ version: 'v1' }),
		save: vi.fn().mockResolvedValue({ version: 'v2' }),
		delete: vi.fn().mockResolvedValue(undefined),
	};
}

const manifest = (
	alias: string,
	api: GwStorageProviderManifest['api'],
	weight?: number,
): GwStorageProviderManifest => ({ type: 'storageProvider', alias, name: alias, weight, api });

const clearDrafts = () => {
	sessionStorage.clear();
	for (const key of Object.keys(localStorage)) if (key.startsWith('gewrit:draft:')) localStorage.removeItem(key);
};

describe('GwDocumentManager', () => {
	let registry: GwExtensionRegistry;
	let holder: GwTextInputContext;
	let editor: GwTextInputApi;
	let provider: ReturnType<typeof fakeProvider>;
	let manager: GwDocumentManager;
	const ctx = {
		host: document.createElement('div'),
		consume: (context: unknown) => (context === GW_EXTENSION_REGISTRY_CONTEXT ? registry : holder) as never,
	};
	const siteTitle = document.title;

	beforeEach(() => {
		clearDrafts();
		registry = new GwExtensionRegistry();
		editor = fakeEditor();
		holder = { current: new State<GwTextInputApi | undefined>(editor) };
		provider = fakeProvider();
		registry.register(
			manifest('Test.Storage', async () => ({ default: () => provider as unknown as GwStorageProviderApi })),
		);
		manager = new GwDocumentManager(ctx, (key) => (key === 'doc_new' ? 'A new one' : key), vi.fn());
		manager.start();
	});

	afterEach(() => {
		manager.stop();
		clearDrafts();
		document.title = siteTitle;
	});

	describe('the provider', () => {
		it('lists the collections and the documents of the provider', async () => {
			expect(await manager.collections()).toEqual([{ id: 'blog', label: 'Blog' }]);
			expect(await manager.list('blog')).toEqual([{ id: 'a', title: 'A' }]);
			expect(provider.list).toHaveBeenCalledWith('blog');
		});

		it('uses the provider with the highest weight', async () => {
			const other = fakeProvider();
			other.collections.mockResolvedValue([{ id: 'local', label: 'Local' }]);
			registry.register(
				manifest('Test.Storage.Heavy', async () => ({ default: () => other as unknown as GwStorageProviderApi }), 5),
			);
			expect(await manager.collections()).toEqual([{ id: 'local', label: 'Local' }]);
		});

		it('loads the provider once', async () => {
			const api = vi.fn(async () => ({ default: () => provider as unknown as GwStorageProviderApi }));
			registry.register(manifest('Test.Storage.Counted', api, 5));
			await manager.collections();
			await manager.list('blog');
			expect(api).toHaveBeenCalledOnce();
		});

		it('makes the provider with the context, once', async () => {
			const factory = vi.fn(() => provider as unknown as GwStorageProviderApi);
			registry.register(manifest('Test.Storage.Factory', async () => ({ default: factory }), 5));
			await manager.collections();
			await manager.list('blog');
			expect(factory).toHaveBeenCalledExactlyOnceWith(ctx);
		});

		it('rejects when the factory of the provider throws', async () => {
			const factory = vi.fn(() => {
				throw new Error('bad setting');
			});
			registry.register(manifest('Test.Storage.Throws', async () => ({ default: factory }), 5));
			await expect(manager.collections()).rejects.toMatchObject({
				kind: 'failed',
				message: expect.stringContaining('Test.Storage.Throws'),
			});
		});

		it('rejects when there is no provider', async () => {
			registry.unregister('Test.Storage');
			await expect(manager.collections()).rejects.toMatchObject({ kind: 'failed' });
		});

		it('rejects when the provider does not load, and tries again next time', async () => {
			registry.unregister('Test.Storage');
			const api = vi
				.fn<GwStorageProviderManifest['api']>()
				.mockRejectedValueOnce(new Error('offline'))
				.mockResolvedValue({ default: () => provider as unknown as GwStorageProviderApi });
			registry.register(manifest('Test.Storage.Flaky', api));
			await expect(manager.collections()).rejects.toMatchObject({
				kind: 'failed',
				message: expect.stringContaining('Test.Storage.Flaky'),
			});
			expect(await manager.collections()).toEqual([{ id: 'blog', label: 'Blog' }]);
		});
	});

	describe('open', () => {
		it('puts the document in the editor, and it is not dirty', async () => {
			await manager.open('blog', 'a');
			expect(provider.read).toHaveBeenCalledWith('blog', 'a');
			expect(editor.getText()).toBe('Text of a');
			expect(manager.state.get()).toEqual({ collection: 'blog', id: 'a', version: 'v1', baseline: 'Text of a' });
			expect(manager.dirty.get()).toBe(false);
		});

		it('keeps the open document when the read fails', async () => {
			await manager.open('blog', 'a');
			provider.read.mockRejectedValue(new GwStorageError('not-found', 'Gone'));
			await expect(manager.open('blog', 'b')).rejects.toMatchObject({ kind: 'not-found' });
			expect(manager.state.get().id).toBe('a');
			expect(editor.getText()).toBe('Text of a');
		});

		it('rejects without an editor', async () => {
			holder.current.set(undefined);
			await expect(manager.open('blog', 'a')).rejects.toThrow('no editor');
		});
	});

	describe('newDocument', () => {
		it('starts an unsaved document with the text, and it is not dirty', () => {
			manager.newDocument('blog', '---\ntitle: \n---\n');
			expect(editor.getText()).toBe('---\ntitle: \n---\n');
			expect(manager.state.get()).toEqual({ collection: 'blog', baseline: '---\ntitle: \n---\n' });
			expect(manager.dirty.get()).toBe(false);
		});

		it('starts an empty document by default', () => {
			editor.setText('old');
			manager.newDocument();
			expect(editor.getText()).toBe('');
			expect(manager.state.get()).toEqual({ collection: undefined, baseline: '' });
		});

		it('rejects without an editor', () => {
			holder.current.set(undefined);
			expect(() => manager.newDocument('blog')).toThrow('no editor');
		});
	});

	describe('dirty', () => {
		it('follows the text of the editor', async () => {
			await manager.open('blog', 'a');
			editor.setText('Text of a, changed');
			expect(manager.dirty.get()).toBe(true);
			editor.setText('Text of a');
			expect(manager.dirty.get()).toBe(false);
		});

		it('follows the editor that is active', async () => {
			await manager.open('blog', 'a');
			const other = fakeEditor('Something else');
			holder.current.set(other);
			expect(other.getText()).toBe('Text of a');
			editor.setText('ignored: not the active editor any more');
			expect(manager.dirty.get()).toBe(false);
			other.setText('Changed');
			expect(manager.dirty.get()).toBe(true);
			holder.current.set(undefined);
			expect(manager.dirty.get()).toBe(false);
		});
	});

	describe('save', () => {
		it('saves an open document with its version, and the new version counts', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.save();
			expect(provider.save).toHaveBeenCalledWith('blog', 'a', 'Changed', 'v1');
			expect(manager.state.get()).toEqual({ collection: 'blog', id: 'a', version: 'v2', baseline: 'Changed' });
			expect(manager.dirty.get()).toBe(false);
		});

		it('keeps the changes when the save fails', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			provider.save.mockRejectedValue(new GwStorageError('conflict', 'Changed on the server'));
			await expect(manager.save()).rejects.toMatchObject({ kind: 'conflict' });
			expect(manager.dirty.get()).toBe(true);
			expect(manager.state.get().version).toBe('v1');
		});

		it('overwrites with force', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.save({ force: true });
			expect(provider.save).toHaveBeenCalledWith('blog', 'a', 'Changed', GW_ANY_VERSION);
		});

		it('leaves the state alone when another document was opened while it saved', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			let finish!: (value: { version: string }) => void;
			provider.save.mockReturnValue(new Promise((resolve) => (finish = resolve)));
			const saving = manager.save();
			manager.newDocument('notes', 'Other');
			finish({ version: 'v2' });
			await saving;
			expect(manager.state.get()).toEqual({ collection: 'notes', baseline: 'Other' });
		});

		it('leaves the state alone when another document was opened while a new one was created', async () => {
			manager.newDocument('blog', 'Mine');
			let finish!: (value: { version: string }) => void;
			provider.create.mockReturnValue(new Promise((resolve) => (finish = resolve)));
			const saving = manager.save({ id: 'mine' });
			await manager.open('blog', 'a');
			finish({ version: 'v1' });
			await saving;
			expect(manager.state.get()).toMatchObject({ collection: 'blog', id: 'a', baseline: 'Text of a' });
		});

		it('keeps edits that were made while it saved', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			provider.save.mockImplementation(async () => {
				editor.setText('Changed again');
				return { version: 'v2' };
			});
			await manager.save();
			expect(manager.state.get().baseline).toBe('Changed');
			expect(manager.dirty.get()).toBe(true);
		});

		it('creates a new document with the id it is given', async () => {
			manager.newDocument('blog');
			editor.setText('Hello');
			await manager.save({ id: '2026-12-12-hello' });
			expect(provider.create).toHaveBeenCalledWith('blog', '2026-12-12-hello', 'Hello');
			expect(manager.state.get()).toEqual({
				collection: 'blog',
				id: '2026-12-12-hello',
				version: 'v1',
				baseline: 'Hello',
			});
			expect(manager.dirty.get()).toBe(false);
		});

		it('saves a document that was created again as a replacement', async () => {
			manager.newDocument('blog');
			editor.setText('Hello');
			await manager.save({ id: 'hello' });
			editor.setText('Hello again');
			await manager.save({ id: 'ignored' });
			expect(provider.save).toHaveBeenCalledWith('blog', 'hello', 'Hello again', 'v1');
		});

		it('needs an id for a new document', async () => {
			manager.newDocument('blog');
			await expect(manager.save()).rejects.toMatchObject({ kind: 'invalid' });
			expect(provider.create).not.toHaveBeenCalled();
		});

		it('needs a collection', async () => {
			await expect(manager.save({ id: 'x' })).rejects.toMatchObject({ kind: 'invalid' });
		});

		it('creates a new document in the collection it is given', async () => {
			manager.newDocument();
			editor.setText('Hello');
			await manager.save({ id: 'hello', collection: 'notes' });
			expect(provider.create).toHaveBeenCalledWith('notes', 'hello', 'Hello');
			expect(manager.state.get().collection).toBe('notes');
		});

		it('prefers the given collection to the one of a new document', async () => {
			manager.newDocument('blog');
			await manager.save({ id: 'hello', collection: 'notes' });
			expect(provider.create).toHaveBeenCalledWith('notes', 'hello', '');
		});

		it('saves a saved document in its own collection', async () => {
			await manager.open('blog', 'a');
			await manager.save({ collection: 'notes' });
			expect(provider.save).toHaveBeenCalledWith('blog', 'a', 'Text of a', 'v1');
		});

		it('rejects without an editor', async () => {
			holder.current.set(undefined);
			await expect(manager.save()).rejects.toThrow('no editor');
		});

		it('passes on a refused create', async () => {
			manager.newDocument('blog');
			provider.create.mockRejectedValue(new GwStorageError('exists', 'Taken'));
			await expect(manager.save({ id: 'a' })).rejects.toMatchObject({ kind: 'exists' });
			expect(manager.state.get().id).toBeUndefined();
		});
	});

	describe('delete', () => {
		it('deletes the open document with the version it was read at, and puts an empty new one in the editor', async () => {
			await manager.open('blog', 'a');
			await manager.delete();
			expect(provider.delete).toHaveBeenCalledWith('blog', 'a', 'v1');
			expect(manager.state.get()).toEqual({ collection: 'blog', baseline: '' });
			expect(editor.getText()).toBe('');
			expect(manager.dirty.get()).toBe(false);
		});

		it('skips the version check when it is forced', async () => {
			await manager.open('blog', 'a');
			await manager.delete({ force: true });
			expect(provider.delete).toHaveBeenCalledWith('blog', 'a', GW_ANY_VERSION);
		});

		it('needs a saved document', async () => {
			manager.newDocument('blog');
			await expect(manager.delete()).rejects.toMatchObject({ kind: 'invalid' });
			expect(provider.delete).not.toHaveBeenCalled();
		});

		it('keeps the document open when the provider refuses', async () => {
			await manager.open('blog', 'a');
			provider.delete.mockRejectedValue(new GwStorageError('conflict', 'Changed'));
			await expect(manager.delete()).rejects.toMatchObject({ kind: 'conflict' });
			expect(manager.state.get()).toMatchObject({ collection: 'blog', id: 'a', version: 'v1' });
		});

		it('leaves the state alone when another document was opened while it ran', async () => {
			await manager.open('blog', 'a');
			let release!: () => void;
			provider.delete.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));
			const done = manager.delete();
			// The provider loads first: the call to it comes a moment later.
			await vi.waitFor(() => expect(provider.delete).toHaveBeenCalled());
			provider.read.mockResolvedValue({ id: 'b', text: 'Text of b', version: 'v7' });
			await manager.open('blog', 'b');
			release();
			await done;
			expect(manager.state.get()).toMatchObject({ collection: 'blog', id: 'b' });
		});
	});

	describe('drafts', () => {
		const KEY = documentKey('blog', 'a');
		const only = () => listDrafts()[0];

		it('keeps the changes of a saved document, with the version it was read at, until they are undone', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await vi.waitFor(() => expect(readDraft(KEY)).toMatchObject({ text: 'Changed', version: 'v1' }));
			editor.setText('Text of a');
			await vi.waitFor(() => expect(readDraft(KEY)).toBeUndefined());
		});

		it('keeps a new text under a key of its own, with its collection', async () => {
			manager.newDocument('notes');
			editor.setText('Fresh');
			await vi.waitFor(() => expect(only()?.draft).toMatchObject({ text: 'Fresh', collection: 'notes' }));
			expect(only()!.ref).toBeUndefined();
			expect(only()!.draft.version).toBeUndefined();
		});

		it('writes at once when the page goes away', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			window.dispatchEvent(new Event('pagehide'));
			expect(readDraft(KEY)?.text).toBe('Changed');
		});

		it('writes at once before another document takes its place', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			manager.newDocument('blog');
			expect(readDraft(KEY)?.text).toBe('Changed');
		});

		it('writes what is left when it stops', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			manager.stop();
			expect(readDraft(KEY)?.text).toBe('Changed');
		});

		it('leaves the draft of another tab alone while nothing was typed here', async () => {
			await manager.open('blog', 'a');
			writeDraft(KEY, { text: 'From another tab', time: 1, version: 'v1' });
			window.dispatchEvent(new Event('pagehide'));
			manager.newDocument('blog');
			expect(readDraft(KEY)?.text).toBe('From another tab');
		});

		it('puts the draft on top of the document that it opens, and saves from its version', async () => {
			writeDraft(KEY, { text: 'Draft', time: 1, version: 'v0' });
			expect(await manager.open('blog', 'a')).toBe(true);
			expect(editor.getText()).toBe('Draft');
			expect(manager.state.get()).toMatchObject({ baseline: 'Text of a', version: 'v0' });
			expect(manager.dirty.get()).toBe(true);
			await manager.save();
			expect(provider.save).toHaveBeenCalledWith('blog', 'a', 'Draft', 'v0');
		});

		it('drops a draft that says what is stored', async () => {
			writeDraft(KEY, { text: 'Text of a', time: 1, version: 'v0' });
			expect(await manager.open('blog', 'a')).toBe(false);
			expect(manager.state.get().version).toBe('v1');
			expect(readDraft(KEY)).toBeUndefined();
		});

		it('keeps the typed text when the open document is opened again', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			expect(await manager.open('blog', 'a')).toBe(true);
			expect(editor.getText()).toBe('Changed');
		});

		it('opens the draft of a document that is gone as a new text', async () => {
			writeDraft(KEY, { text: 'Draft', time: 1, version: 'v0' });
			provider.read.mockRejectedValue(new GwStorageError('not-found', 'Gone'));
			expect(await manager.open('blog', 'a')).toBe(true);
			expect(editor.getText()).toBe('Draft');
			expect(manager.state.get()).toEqual({ collection: 'blog', baseline: '' });
			expect(readDraft(KEY)).toBeUndefined();
			expect(only()?.draft.text).toBe('Draft');
		});

		it('fails to open a gone document that has no draft, and any other failure', async () => {
			provider.read.mockRejectedValue(new GwStorageError('not-found', 'Gone'));
			await expect(manager.open('blog', 'a')).rejects.toMatchObject({ kind: 'not-found' });
			writeDraft(KEY, { text: 'Draft', time: 1, version: 'v0' });
			provider.read.mockRejectedValue(new GwStorageError('failed', 'Down'));
			await expect(manager.open('blog', 'a')).rejects.toMatchObject({ kind: 'failed' });
			expect(manager.state.get()).toEqual({ baseline: '' });
		});

		it('drops the draft of a document that is saved', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.save();
			expect(readDraft(KEY)).toBeUndefined();
		});

		it('keeps what was typed while the save ran, on the new version', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			let release!: (saved: { version: string }) => void;
			provider.save.mockReturnValue(new Promise((resolve) => (release = resolve)));
			const done = manager.save();
			await vi.waitFor(() => expect(provider.save).toHaveBeenCalled());
			editor.setText('Changed more');
			release({ version: 'v2' });
			await done;
			expect(readDraft(KEY)).toMatchObject({ text: 'Changed more', version: 'v2' });
		});

		it('drops the saved draft when another document was opened while the save ran', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			let release!: (saved: { version: string }) => void;
			provider.save.mockReturnValue(new Promise((resolve) => (release = resolve)));
			const done = manager.save();
			await vi.waitFor(() => expect(provider.save).toHaveBeenCalled());
			manager.newDocument('blog');
			release({ version: 'v2' });
			await done;
			expect(readDraft(KEY)).toBeUndefined();
		});

		it('drops the draft of a new text that is saved', async () => {
			manager.newDocument('blog');
			editor.setText('Fresh');
			await manager.save({ id: 'fresh' });
			expect(listDrafts()).toEqual([]);
		});

		it('drops the draft of a document that is deleted', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.delete();
			expect(listDrafts()).toEqual([]);
			expect(editor.getText()).toBe('');
		});

		it('goes back to the saved text when the changes are discarded', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.discard();
			expect(editor.getText()).toBe('Text of a');
			expect(manager.dirty.get()).toBe(false);
			expect(listDrafts()).toEqual([]);
		});

		it('keeps the text and its draft when the document cannot be read again', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			provider.read.mockRejectedValueOnce(new GwStorageError('failed', 'Offline'));
			await expect(manager.discard()).rejects.toThrow('Offline');
			expect(editor.getText()).toBe('Changed');
			expect(manager.dirty.get()).toBe(true);
			await vi.waitFor(() => expect(listDrafts().map((entry) => entry.draft.text)).toEqual(['Changed']));
		});

		it('discards nothing when another document was opened while it read', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			let answer!: (value: unknown) => void;
			provider.read.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
			const discarding = manager.discard();
			await vi.waitFor(() => expect(answer).toBeDefined());
			manager.newDocument('blog', 'Other');
			answer({ id: 'a', text: 'Text of a', version: 'v1' });
			await discarding;
			expect(editor.getText()).toBe('Other');
			expect(listDrafts().map((entry) => entry.draft.text)).toEqual(['Changed']);
		});

		it('empties a new text when it is discarded', async () => {
			manager.newDocument('blog');
			editor.setText('Fresh');
			await manager.discard();
			expect(editor.getText()).toBe('');
			expect(listDrafts()).toEqual([]);
		});

		describe('resume', () => {
			const OLD = 'gewrit:draft:new:old';
			const NEWER = 'gewrit:draft:new:newer';
			beforeEach(() => {
				writeDraft(OLD, { text: 'Old', time: 1, collection: 'notes' });
				writeDraft(NEWER, { text: 'Newer', time: 2 });
			});

			it('opens the newest new text in a tab that has none of its own', () => {
				expect(manager.resume()).toBe(true);
				expect(editor.getText()).toBe('Newer');
				expect(manager.dirty.get()).toBe(true);
			});

			it('opens the text of the tab after a reload', () => {
				sessionStorage.setItem('gewrit:draft', OLD);
				expect(manager.resume()).toBe(true);
				expect(editor.getText()).toBe('Old');
				expect(manager.state.get()).toEqual({ collection: 'notes', baseline: '' });
			});

			it('stays empty when the new text of the tab was empty', () => {
				sessionStorage.setItem('gewrit:draft', 'gewrit:draft:new:empty');
				expect(manager.resume()).toBe(false);
				expect(editor.getText()).toBe('');
			});

			it('opens the draft that it is asked for, and goes on writing to it', async () => {
				expect(manager.resume(OLD)).toBe(true);
				editor.setText('Old and more');
				await vi.waitFor(() => expect(readDraft(OLD)?.text).toBe('Old and more'));
				expect(manager.resume('gewrit:draft:new:none')).toBe(false);
			});

			it('does not replace a text that was typed already', () => {
				editor.setText('Typed before the start');
				expect(manager.resume()).toBe(false);
				expect(editor.getText()).toBe('Typed before the start');
			});

			it('finds nothing without drafts', () => {
				clearDrafts();
				expect(manager.resume()).toBe(false);
			});
		});

		it('asks the browser to keep the page only while a draft cannot be written', async () => {
			const leave = () => {
				const event = new Event('beforeunload', { cancelable: true });
				window.dispatchEvent(event);
				return event.defaultPrevented;
			};
			await manager.open('blog', 'a');
			editor.setText('Changed');
			expect(leave()).toBe(false);
			const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
				throw new Error('full');
			});
			editor.setText('Changed more');
			expect(leave()).toBe(true);
			full.mockRestore();
			editor.setText('Changed again');
			expect(leave()).toBe(false);
		});
	});

	describe('other tabs', () => {
		const KEY = documentKey('blog', 'a');
		let other: BroadcastChannel;
		let heard: TabMessage[];
		let deletedElsewhere: () => void;
		let selection: { start: number; end: number };

		beforeEach(() => {
			deletedElsewhere = vi.fn();
			manager.stop();
			selection = { start: 0, end: 0 };
			editor.getSelection = () => selection;
			editor.setSelection = (start, end) => void (selection = { start, end });
			manager = new GwDocumentManager(ctx, (key) => key, deletedElsewhere);
			manager.start();
			heard = [];
			other = new BroadcastChannel(tabChannel());
			other.addEventListener('message', (event) => heard.push(event.data as TabMessage));
		});

		afterEach(() => other.close());

		/** Send a message as another tab does, and wait until the manager has had it. */
		async function send(message: TabMessage): Promise<void> {
			const mine = new BroadcastChannel(tabChannel());
			const arrived = new Promise((resolve) => mine.addEventListener('message', resolve));
			other.postMessage(message);
			await arrived;
			await new Promise((resolve) => setTimeout(resolve));
			mine.close();
		}

		const types = () => heard.map((message) => message.type);

		it('tells them what was typed, with the draft', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await vi.waitFor(() => expect(heard).toEqual([{ type: 'changed', key: KEY, text: 'Changed', version: 'v1' }]));
		});

		it('takes over what another tab typed, keeps the caret, and says nothing back', async () => {
			await manager.open('blog', 'a');
			selection = { start: 2, end: 40 };
			await send({ type: 'changed', key: KEY, text: 'Theirs', version: 'v1' });
			expect(editor.getText()).toBe('Theirs');
			expect(selection).toEqual({ start: 2, end: 6 });
			expect(manager.dirty.get()).toBe(true);
			window.dispatchEvent(new Event('pagehide'));
			await new Promise((resolve) => setTimeout(resolve, 400));
			expect(heard).toEqual([]);
			expect(readDraft(KEY)).toBeUndefined();
		});

		it('keeps what was typed here and is not in the draft yet', async () => {
			await manager.open('blog', 'a');
			editor.setText('Mine');
			await send({ type: 'changed', key: KEY, text: 'Theirs', version: 'v1' });
			expect(editor.getText()).toBe('Mine');
			// The other tab gets this text, so that both hold the same.
			await vi.waitFor(() => expect(heard).toContainEqual({ type: 'changed', key: KEY, text: 'Mine', version: 'v1' }));
		});

		it('takes no notice of a text that is not open', async () => {
			await manager.open('blog', 'a');
			await send({ type: 'changed', key: documentKey('blog', 'b'), text: 'Theirs' });
			expect(editor.getText()).toBe('Text of a');
		});

		it('takes no notice without an editor', async () => {
			await manager.open('blog', 'a');
			holder.current.set(undefined);
			await send({ type: 'changed', key: KEY, text: 'Theirs', version: 'v1' });
			expect(editor.getText()).toBe('Text of a');
		});

		it('takes over the text and the version that another tab saved', async () => {
			await manager.open('blog', 'a');
			await send({ type: 'saved', key: KEY, text: 'Theirs', version: 'v5', collection: 'blog', id: 'a' });
			expect(editor.getText()).toBe('Theirs');
			expect(manager.dirty.get()).toBe(false);
			expect(manager.state.get()).toEqual({ collection: 'blog', id: 'a', version: 'v5', baseline: 'Theirs' });
		});

		it('tells them what it saved, and what was typed while it ran', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.save();
			await vi.waitFor(() => expect(types()).toContain('saved'));
			expect(heard.find((message) => message.type === 'saved')).toEqual({
				type: 'saved',
				key: KEY,
				text: 'Changed',
				version: 'v2',
				collection: 'blog',
				id: 'a',
			});
		});

		it('tells them what it saved after it went on to another document', async () => {
			await manager.open('blog', 'a');
			let release!: (saved: { version: string }) => void;
			provider.save.mockReturnValue(new Promise((resolve) => (release = resolve)));
			const done = manager.save();
			await vi.waitFor(() => expect(provider.save).toHaveBeenCalled());
			manager.newDocument('blog');
			release({ version: 'v2' });
			await done;
			await vi.waitFor(() => expect(types()).toContain('saved'));
		});

		it('follows a new text that another tab saved for the first time', async () => {
			writeDraft('gewrit:draft:new:x', { text: 'Fresh', time: 1 });
			manager.resume();
			await send({
				type: 'saved',
				key: 'gewrit:draft:new:x',
				text: 'Fresh',
				version: 'v1',
				collection: 'notes',
				id: 'fresh',
			});
			expect(manager.state.get()).toEqual({ collection: 'notes', id: 'fresh', version: 'v1', baseline: 'Fresh' });
			expect(manager.dirty.get()).toBe(false);
		});

		it('tells them that the changes were discarded', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await manager.discard();
			await vi.waitFor(() => expect(types()).toContain('discarded'));
		});

		it('goes back to the saved text when another tab discards', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			await send({ type: 'discarded', key: KEY });
			expect(editor.getText()).toBe('Text of a');
			expect(manager.dirty.get()).toBe(false);
		});

		it('tells them that a document was deleted', async () => {
			await manager.open('blog', 'a');
			await manager.delete();
			await vi.waitFor(() => expect(heard).toContainEqual({ type: 'deleted', key: KEY }));
		});

		it('keeps the text as a new one when another tab deletes the document, and says so', async () => {
			await manager.open('blog', 'a');
			await send({ type: 'deleted', key: KEY });
			expect(manager.state.get()).toEqual({ collection: 'blog', baseline: '' });
			expect(editor.getText()).toBe('Text of a');
			expect(listDrafts().map((entry) => entry.draft.text)).toEqual(['Text of a']);
			expect(deletedElsewhere).toHaveBeenCalledOnce();
		});

		it('does not hear a Gewrit in another folder of the site', async () => {
			await manager.open('blog', 'a');
			manager.stop();
			const base = document.createElement('base');
			base.href = '/other-site/';
			document.head.append(base);
			manager.start();
			// The manager took its name from the folder. The message is sent from this one.
			base.remove();
			await send({ type: 'deleted', key: KEY });
			expect(manager.state.get().id).toBe('a');
		});

		it('hears nothing after it stops', async () => {
			await manager.open('blog', 'a');
			manager.stop();
			await send({ type: 'changed', key: KEY, text: 'Theirs', version: 'v1' });
			expect(editor.getText()).toBe('Text of a');
		});
	});

	describe('no text is lost', () => {
		const KEY = documentKey('blog', 'a');
		const full = () =>
			vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
				throw new Error('full');
			});
		/** A provider call that stays open until it is released. */
		function held<T>(method: ReturnType<typeof vi.fn>): (value: T) => void {
			let release!: (value: T) => void;
			method.mockReturnValueOnce(new Promise<T>((resolve) => (release = resolve)));
			return (value) => release(value);
		}

		let other: BroadcastChannel;
		beforeEach(() => void (other = new BroadcastChannel(tabChannel())));
		afterEach(() => {
			other.close();
			vi.restoreAllMocks();
		});

		async function send(message: TabMessage): Promise<void> {
			const mine = new BroadcastChannel(tabChannel());
			const arrived = new Promise((resolve) => mine.addEventListener('message', resolve));
			other.postMessage(message);
			await arrived;
			await new Promise((resolve) => setTimeout(resolve));
			mine.close();
		}

		it('does not leave a text whose draft cannot be written', async () => {
			await manager.open('blog', 'a');
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			full();
			editor.setText('Precious');
			await expect(manager.open('blog', 'b')).rejects.toMatchObject({ kind: 'failed' });
			expect(() => manager.newDocument('blog')).toThrow('draft');
			writeDraftless();
			expect(() => manager.resume('gewrit:draft:new:x')).toThrow('draft');
			expect(editor.getText()).toBe('Precious');
		});

		/** A draft that is there although the storage takes no more. */
		function writeDraftless(): void {
			const value = JSON.stringify({ text: 'Older', time: 1 });
			vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => (key === 'gewrit:draft:new:x' ? value : null));
		}

		it('keeps the old draft of a gone document when the new one cannot be written', async () => {
			writeDraft(KEY, { text: 'Draft', time: 1, version: 'v0' });
			provider.read.mockRejectedValue(new GwStorageError('not-found', 'Gone'));
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			full();
			await manager.open('blog', 'a');
			expect(editor.getText()).toBe('Draft');
			expect(readDraft(KEY)?.text).toBe('Draft');
		});

		it('changes nothing when it resumes the new text that is open', async () => {
			manager.newDocument('blog');
			editor.setText('First');
			window.dispatchEvent(new Event('pagehide'));
			const key = listDrafts()[0]!.key;
			editor.setText('First and more');
			expect(manager.resume(key)).toBe(false);
			expect(editor.getText()).toBe('First and more');
		});

		it('ignores a change that was typed on another version', async () => {
			await manager.open('blog', 'a');
			await send({ type: 'changed', key: KEY, text: 'Older', version: 'v0' });
			expect(editor.getText()).toBe('Text of a');
		});

		it('keeps what was typed here when another tab says that it saved', async () => {
			await manager.open('blog', 'a');
			editor.setText('Newer');
			await send({ type: 'saved', key: KEY, text: 'Older', version: 'v5', collection: 'blog', id: 'a' });
			expect(editor.getText()).toBe('Newer');
			expect(manager.state.get()).toMatchObject({ version: 'v5', baseline: 'Older' });
			expect(readDraft(KEY)).toMatchObject({ text: 'Newer', version: 'v5' });
		});

		it('sends no older text after its own save', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			const release = held<{ version: string }>(provider.save);
			const done = manager.save();
			await vi.waitFor(() => expect(provider.save).toHaveBeenCalled());
			const heard: TabMessage[] = [];
			other.addEventListener('message', (event) => heard.push(event.data as TabMessage));
			release({ version: 'v2' });
			await done;
			await new Promise((resolve) => setTimeout(resolve, 400));
			expect(heard.map((message) => message.type)).toEqual(['saved']);
		});

		it('drafts what was typed before it started', async () => {
			manager.stop();
			editor.setText('Typed early');
			manager.start();
			await vi.waitFor(() => expect(listDrafts()[0]?.draft.text).toBe('Typed early'));
		});

		it('lets the last open win, also when an earlier one answers later', async () => {
			const release = held<{ id: string; text: string; version: string }>(provider.read);
			const slow = manager.open('blog', 'slow');
			await vi.waitFor(() => expect(provider.read).toHaveBeenCalled());
			await manager.open('blog', 'a');
			release({ id: 'slow', text: 'Slow', version: 'v1' });
			expect(await slow).toBe(false);
			expect(editor.getText()).toBe('Text of a');
		});
	});

	it('says nothing about an open that failed after another one was chosen', async () => {
		let fail!: (error: Error) => void;
		provider.read.mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)));
		const slow = manager.open('blog', 'slow');
		await vi.waitFor(() => expect(provider.read).toHaveBeenCalled());
		manager.newDocument('blog');
		fail(new GwStorageError('failed', 'Down'));
		expect(await slow).toBe(false);
	});

	describe('the page', () => {
		it('names the document in the title, and marks unsaved changes', async () => {
			expect(document.title).toBe(siteTitle);
			await manager.open('blog', 'a');
			expect(document.title).toBe(`a — ${siteTitle}`);
			editor.setText('Changed');
			expect(document.title).toBe(`● a — ${siteTitle}`);
		});

		it('calls a new document that has changes by its term', () => {
			manager.newDocument('blog');
			expect(document.title).toBe(siteTitle);
			editor.setText('Hello');
			expect(document.title).toBe(`● A new one — ${siteTitle}`);
		});

		it('lets go of the page when it stops', async () => {
			await manager.open('blog', 'a');
			editor.setText('Changed');
			manager.stop();
			expect(document.title).toBe(siteTitle);
			expect(manager.dirty.get()).toBe(false);
			const event = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
			manager.stop();
		});

		it('does nothing when it is started twice', async () => {
			manager.start();
			await manager.open('blog', 'a');
			manager.stop();
			expect(document.title).toBe(siteTitle);
		});
	});
});
