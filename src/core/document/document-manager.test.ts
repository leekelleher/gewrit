import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GwEditorApi, GwEditorContext } from '../editor/editor-context.ts';
import type { GwStorageProviderManifest } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { GW_ANY_VERSION, GwStorageError } from '../storage/storage.ts';
import type { GwStorageProviderApi } from '../storage/storage.ts';
import { GwDocumentManager } from './document-manager.ts';

/** An editor that holds text and nothing else. */
function fakeEditor(initial = ''): GwEditorApi {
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

describe('GwDocumentManager', () => {
	let registry: GwExtensionRegistry;
	let holder: GwEditorContext;
	let editor: GwEditorApi;
	let provider: ReturnType<typeof fakeProvider>;
	let manager: GwDocumentManager;
	const ctx = { host: document.createElement('div'), consume: () => undefined as never };
	const siteTitle = document.title;

	beforeEach(() => {
		registry = new GwExtensionRegistry();
		editor = fakeEditor();
		holder = { current: new State<GwEditorApi | undefined>(editor) };
		provider = fakeProvider();
		registry.register(
			manifest('Test.Storage', async () => ({ default: () => provider as unknown as GwStorageProviderApi })),
		);
		manager = new GwDocumentManager(registry, holder, (key) => (key === 'gw_new_document' ? 'A new one' : key), ctx);
		manager.start();
	});

	afterEach(() => {
		manager.stop();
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
			expect(manager.dirty.get()).toBe(true);
			editor.setText('ignored: not the active editor any more');
			other.setText('Text of a');
			expect(manager.dirty.get()).toBe(false);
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
		it('deletes the open document with the version it was read at, and keeps its text as a document not saved', async () => {
			await manager.open('blog', 'a');
			await manager.delete();
			expect(provider.delete).toHaveBeenCalledWith('blog', 'a', 'v1');
			expect(manager.state.get()).toEqual({ collection: 'blog', baseline: '' });
			expect(editor.getText()).toBe('Text of a');
			expect(manager.dirty.get()).toBe(true);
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

		it('asks the browser to confirm before the page closes with unsaved changes', async () => {
			const clean = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(clean);
			expect(clean.defaultPrevented).toBe(false);

			await manager.open('blog', 'a');
			editor.setText('Changed');
			const dirty = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(dirty);
			expect(dirty.defaultPrevented).toBe(true);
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
