import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry, State } from '@gewrit/core';
import type { GwTextInputApi, GwTextInputContext } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwDocumentManager } from './document-manager.ts';
import { listDrafts } from './drafts.ts';
import { tabChannel } from './tabs.ts';
import type { TabMessage } from './tabs.ts';
import type { GwStorageProviderApi } from './storage.ts';
import type { GwDocumentView } from './view.ts';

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

const fakeView = (): GwDocumentView => ({
	element: document.createElement('div'),
	focus: vi.fn(),
	setText: vi.fn(),
});

const provider = {
	collections: async () => [],
	list: async () => [],
	read: async () => ({ id: 'a', text: 'Text of a', version: 'v1' }),
	create: async () => ({ version: 'v1' }),
	save: async () => ({ version: 'v2' }),
	delete: async () => {},
} as GwStorageProviderApi;

const clearDrafts = () => {
	sessionStorage.clear();
	for (const key of Object.keys(localStorage)) if (key.startsWith('gewrit:draft:')) localStorage.removeItem(key);
};

describe('the text and the view of the document manager', () => {
	let holder: GwTextInputContext;
	let editor: GwTextInputApi;
	let manager: GwDocumentManager;
	let deletedElsewhere: (view: GwDocumentView) => void;

	beforeEach(() => {
		clearDrafts();
		const registry = new GwExtensionRegistry();
		registry.register({
			type: 'storageProvider',
			alias: 'Test.Storage',
			name: 'Storage',
			api: async () => ({ default: () => provider }),
		});
		editor = fakeEditor();
		holder = { current: new State<GwTextInputApi | undefined>(editor) };
		deletedElsewhere = vi.fn();
		const ctx = {
			host: document.createElement('div'),
			consume: (context: unknown) => (context === GW_EXTENSION_REGISTRY_CONTEXT ? registry : holder) as never,
		};
		manager = new GwDocumentManager(ctx, (key) => key, deletedElsewhere);
		manager.start();
	});

	afterEach(() => {
		manager.stop();
		clearDrafts();
	});

	it('holds the text of the editor', async () => {
		await manager.open('blog', 'a');
		expect(manager.text.get()).toBe('Text of a');
		editor.setText('Changed');
		expect(manager.text.get()).toBe('Changed');
	});

	it('puts its text in an editor that appears', async () => {
		await manager.open('blog', 'a');
		holder.current.set(undefined);
		expect(manager.view.get()).toBeUndefined();
		const other = fakeEditor('Something else');
		holder.current.set(other);
		expect(other.getText()).toBe('Text of a');
		expect(manager.view.get()?.element).toBe(other.element);
		expect(manager.dirty.get()).toBe(false);
	});

	it('shows the text in an attached view, and leaves the editor alone', async () => {
		await manager.open('blog', 'a');
		const view = fakeView();
		manager.attach(view);
		expect(manager.view.get()).toBe(view);
		expect(view.setText).toHaveBeenLastCalledWith('Text of a');
		editor.setText('Typed in a field');
		expect(manager.text.get()).toBe('Text of a');
		holder.current.set(fakeEditor('A field'));
		expect(manager.view.get()).toBe(view);
	});

	it('takes the edits of a view', async () => {
		await manager.open('blog', 'a');
		manager.attach(fakeView());
		manager.edit('Changed');
		expect(manager.text.get()).toBe('Changed');
		expect(manager.dirty.get()).toBe(true);
		await vi.waitFor(() => expect(listDrafts()[0]?.draft.text).toBe('Changed'));
	});

	it('gives the text back to the editor when the view goes', async () => {
		await manager.open('blog', 'a');
		const detach = manager.attach(fakeView());
		manager.edit('Changed');
		detach();
		expect(editor.getText()).toBe('Changed');
		expect(manager.view.get()?.element).toBe(editor.element);
	});

	it('does not set the text of an editor that has it already', async () => {
		await manager.open('blog', 'a');
		const detach = manager.attach(fakeView());
		const setText = vi.spyOn(editor, 'setText');
		detach();
		expect(setText).not.toHaveBeenCalled();
	});

	it('ignores the detach of a view that was replaced', () => {
		const detach = manager.attach(fakeView());
		const second = fakeView();
		manager.attach(second);
		detach();
		expect(manager.view.get()).toBe(second);
	});

	it('opens and saves with a view and no editor', async () => {
		holder.current.set(undefined);
		manager.attach(fakeView());
		await manager.open('blog', 'a');
		manager.edit('Changed');
		await manager.save();
		expect(manager.state.get()).toMatchObject({ version: 'v2', baseline: 'Changed' });
	});

	it('says when another text is put in place, and not when it is saved', async () => {
		const count = manager.loaded.get();
		await manager.open('blog', 'a');
		manager.edit('Changed');
		await manager.save();
		expect(manager.loaded.get()).toBe(count + 1);
		manager.newDocument('blog');
		expect(manager.loaded.get()).toBe(count + 2);
	});

	/** Send a message as another tab does, and wait until the manager has had it. */
	async function send(message: TabMessage): Promise<void> {
		const other = new BroadcastChannel(tabChannel());
		const mine = new BroadcastChannel(tabChannel());
		const arrived = new Promise((resolve) => mine.addEventListener('message', resolve));
		other.postMessage(message);
		await arrived;
		await new Promise((resolve) => setTimeout(resolve));
		other.close();
		mine.close();
	}

	it('asks the view to keep the caret for a text from another tab', async () => {
		await manager.open('blog', 'a');
		const view = fakeView();
		manager.attach(view);
		await send({ type: 'changed', key: manager.key, text: 'Theirs', version: 'v1' });
		expect(view.setText).toHaveBeenLastCalledWith('Theirs', { keep: true });
		expect(manager.text.get()).toBe('Theirs');
	});

	it('keeps up with another tab while there is no view', async () => {
		await manager.open('blog', 'a');
		holder.current.set(undefined);
		await send({ type: 'changed', key: manager.key, text: 'Theirs', version: 'v1' });
		await send({ type: 'deleted', key: manager.key });
		expect(manager.text.get()).toBe('Theirs');
		expect(deletedElsewhere).not.toHaveBeenCalled();
		holder.current.set(editor);
		expect(editor.getText()).toBe('Theirs');
	});
});
