import type { GwAppElement, GwTextInputApi, GwNotificationElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { FakeStorage } from '@gewrit/test-utils';
import { appHost, documentsOf, FAKE_STORAGE_FAILURE, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { newDocument } from './commands.ts';
import { listDrafts } from './drafts.ts';
import { extensions as documents } from './extension.ts';

const MOD = /mac|iphone|ipad/i.test(navigator.platform) ? 'Meta' : 'Control';

let app: GwAppElement;
let editor: GwTextInputApi;
let storage: FakeStorage;

beforeEach(async () => {
	storage = fakeStorage();
	app = await mountApp(...textarea, ...storage.extensions, ...documents);
	// The engine loads lazily.
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	editor = app.textInput.current.get()!;
});

afterEach(() => {
	unmountApps();
});

const run = (alias: string) => app.commands.execute(`Gw.Command.Document.${alias}`, editor.element);

/** The element of the modal with this tag, once it is open. */
const modal = <T extends HTMLElement>(tag: string) =>
	vi.waitFor(() => {
		const entry = app.modals.entries.get().find((e) => e.element.localName === tag);
		expect(entry).toBeDefined();
		return entry!.element as T;
	});

const click = (root: HTMLElement, selector: string) => root.shadowRoot!.querySelector<HTMLElement>(selector)!.click();

/** Press the button of the confirm modal that is open. */
async function answerConfirm(button: 'confirm' | 'cancel') {
	const confirm = await modal('gw-confirm-modal');
	await vi.waitFor(() => expect(confirm.shadowRoot!.querySelector(`button.${button}`)).not.toBeNull());
	click(confirm, `button.${button}`);
}

const toasts = () => app.notifications.entries.get().map((e) => e.element as GwNotificationElement);
/** The messages of `peek()`: they go to the status of the footer. */
const statuses = () => app.notifications.statuses.get().map((entry) => entry.data);

const serverDocument = (collection: string, id: string) => storage.store.get(collection)!.get(id);

describe('commands with a view and no focused editor', () => {
	const view = (suggestId?: () => string) => ({
		element: document.createElement('div'),
		focus: vi.fn(),
		setText: vi.fn(),
		...(suggestId ? { suggestId } : {}),
	});

	it('saves, and starts a new document in the same collection', async () => {
		await documentsOf(app).open('notes', 'scratch');
		const shown = view();
		documentsOf(app).attach(shown);
		app.textInput.current.set(undefined);
		documentsOf(app).edit('Changed');
		await app.commands.execute('Gw.Command.Document.Save', appHost(app));
		expect(serverDocument('notes', 'scratch')!.text).toBe('Changed');
		await app.commands.execute('Gw.Command.Document.New', appHost(app));
		expect(documentsOf(app).state.get().collection).toBe('notes');
		expect(shown.focus).toHaveBeenCalled();
	});

	it('do nothing when nothing shows the document, also when called directly', async () => {
		app.textInput.current.set(undefined);
		const state = documentsOf(app).state.get();
		await newDocument.execute({ host: app, consume: () => documentsOf(app) as never });
		expect(documentsOf(app).state.get()).toBe(state);
	});

	it('does not take over a collection that the view has fixed', async () => {
		await documentsOf(app).open('notes', 'scratch');
		documentsOf(app).attach(view(() => ''));
		await app.commands.execute('Gw.Command.Document.New', appHost(app));
		expect(documentsOf(app).state.get().collection).toBeUndefined();
	});
});

describe('the first save of a view that suggests a filename', () => {
	it('fixes the collection, and fills in the filename', async () => {
		documentsOf(app).newDocument('notes');
		documentsOf(app).attach({
			element: document.createElement('div'),
			focus: () => {},
			setText: () => {},
			suggestId: () => 'suggested',
		});
		documentsOf(app).edit('Text');
		const done = app.commands.execute('Gw.Command.Document.Save', appHost(app));
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('suggested'));
		expect(dialog.shadowRoot!.querySelector('#collection')).toBeNull();
		click(dialog, 'button[type=submit]');
		await done;
		expect(serverDocument('notes', 'suggested')!.text).toBe('Text');
	});
});

describe('New', () => {
	it('starts an empty document, with the focus in the editor', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		expect(editor.getText()).toBe('');
		expect(editor.element.shadowRoot!.activeElement).not.toBeNull();
		expect(documentsOf(app).dirty.get()).toBe(false);
	});

	it('uses the collection of the open document', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes' });
		expect(documentsOf(app).state.get().id).toBeUndefined();
	});

	it('starts another text without asking, and keeps the draft', async () => {
		editor.setText('My unsaved text');
		await run('New');
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(editor.getText()).toBe('');
		expect(listDrafts().map((entry) => entry.draft.text)).toEqual(['My unsaved text']);
	});

	it('does nothing without an editor', async () => {
		app.textInput.current.set(undefined);
		const state = documentsOf(app).state.get();
		await app.commands.execute('Gw.Command.Document.New', appHost(app));
		expect(documentsOf(app).state.get()).toBe(state);
	});
});

describe('Save', () => {
	it('says that it is still saving when it is asked again meanwhile', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed');
		storage.delay = 100;
		const first = run('Save');
		await run('Save');
		expect(statuses().at(-1)).toMatchObject({ message: '#doc_saving' });
		await first;
	});

	it('says there is nothing to save when a saved document has not changed', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('Save');
		expect(statuses()[0]).toMatchObject({ message: '#doc_no_changes' });
		expect(serverDocument('notes', 'scratch')!.version).toBe(1);
	});

	it('saves the changes of a saved document', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		await run('Save');
		expect(serverDocument('notes', 'scratch')).toMatchObject({ text: 'Changed text', version: 2 });
		expect(statuses()[0]).toMatchObject({ message: '#doc_saved', color: 'positive' });
		expect(documentsOf(app).dirty.get()).toBe(false);
	});

	it('saves with the shortcut', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
		await vi.waitFor(() => expect(serverDocument('notes', 'scratch')!.text).toBe('Changed text'));
	});

	const field = (dialog: Element) => dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!;

	/** Answer the "Save as" dialog: type a filename, and choose a collection. */
	async function saveAs(id: string, collection?: string) {
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		field(dialog).value = id;
		if (collection) dialog.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value = collection;
		click(dialog, 'button[type=submit]');
		return dialog;
	}

	it('asks for a collection and a filename, and leaves the text as it is', async () => {
		const text = '---\ntitle: My post\ndate: 2026-12-12\nslug: \n---\n';
		editor.setText(text);
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		expect(field(dialog).value).toBe('');
		expect(dialog.shadowRoot!.activeElement).toBe(field(dialog));
		expect(dialog.shadowRoot!.querySelector('label[for=id]')!.textContent).toBe('Filename');
		await saveAs('my-post', 'notes');
		await done;
		expect(serverDocument('notes', 'my-post')?.text).toBe(text);
		expect(editor.getText()).toBe(text);
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes', id: 'my-post' });
		expect(statuses()[0]).toMatchObject({ message: '#doc_saved' });
	});

	it('suggests the collection of the new document', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		editor.setText('A note');
		void run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() =>
			expect(dialog.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value).toBe('notes'),
		);
	});

	it('asks again when the filename is taken, and says why', async () => {
		editor.setText('A note');
		const done = run('Save');
		await saveAs('scratch', 'notes');
		await vi.waitFor(async () => {
			const again = await modal('gw-document-save-as');
			expect(again.shadowRoot!.querySelector('.error')?.textContent).toContain('already');
			expect(field(again).value).toBe('scratch');
			expect(again.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value).toBe('notes');
		});
		expect(toasts()).toHaveLength(0);
		await saveAs('another', 'notes');
		await done;
		expect(serverDocument('notes', 'another')?.text).toBe('A note');
		expect(serverDocument('notes', 'scratch')!.version).toBe(1);
	});

	it('reports a failed create of a new document, and does not ask again', async () => {
		editor.setText('A note');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		storage.failing = true;
		await saveAs('fine');
		await done;
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(editor.getText()).toBe('A note');
	});

	it('does not save when the user cancels the question', async () => {
		editor.setText('Just a note');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		click(dialog, 'button[type=button]');
		await done;
		expect(storage.store.get('notes')!.size).toBe(1);
		expect(toasts()).toHaveLength(0);
		expect(documentsOf(app).state.get().id).toBeUndefined();
	});

	it('does not accept an id the server would refuse', async () => {
		editor.setText('Just a note');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		const form = dialog.shadowRoot!.querySelector('form')!;
		form.querySelector<HTMLInputElement>('#id')!.value = '../etc';
		form.requestSubmit();
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('.error')?.textContent).toContain('Use letters'));
		expect(app.modals.entries.get()).toHaveLength(1);

		form.querySelector<HTMLInputElement>('#id')!.value = 'fine';
		form.requestSubmit();
		await done;
		expect(serverDocument('blog', 'fine')).toBeDefined();
	});

	it('does not accept a question without a collection', async () => {
		storage.failing = true;
		editor.setText('Just a note');
		void run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		dialog.shadowRoot!.querySelector('form')!.requestSubmit();
		expect(app.modals.entries.get()).toHaveLength(1);
	});

	it('does not save twice when it runs again before the first save is done', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		const save = vi.spyOn(documentsOf(app), 'save');
		await Promise.all([run('Save'), run('Save')]);
		expect(save).toHaveBeenCalledOnce();
		expect(serverDocument('notes', 'scratch')).toMatchObject({ text: 'Changed text', version: 2 });
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(toasts().filter((t) => t.color === 'danger')).toHaveLength(0);
		// And it saves again once the first is done.
		editor.setText('Changed again');
		await run('Save');
		expect(serverDocument('notes', 'scratch')).toMatchObject({ text: 'Changed again', version: 3 });
	});

	it('says so when the server cannot be reached, and keeps the changes', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		storage.failing = true;
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(documentsOf(app).dirty.get()).toBe(true);
	});

	it('reports an error that is not a storage error, and logs it', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		vi.spyOn(documentsOf(app), 'save').mockRejectedValue('odd');
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: 'odd', color: 'danger' });
		expect(error).toHaveBeenCalled();
	});

	it('does not stack on a dialog that is open', async () => {
		editor.setText('Just a note');
		void run('Save');
		await modal('gw-document-save-as');
		await run('Save');
		expect(app.modals.entries.get()).toHaveLength(1);
	});

	it('does nothing without an editor', async () => {
		app.textInput.current.set(undefined);
		await app.commands.execute('Gw.Command.Document.Save', appHost(app));
		expect(toasts()).toHaveLength(0);
	});

	describe('when the document changed on the server', () => {
		beforeEach(async () => {
			await documentsOf(app).open('notes', 'scratch');
			editor.setText('My changes');
			serverDocument('notes', 'scratch')!.text = 'Their changes';
			serverDocument('notes', 'scratch')!.version += 1;
		});

		it('overwrites it when the user says so', async () => {
			const done = run('Save');
			const dialog = await modal('gw-document-conflict');
			await vi.waitFor(() => expect(dialog.shadowRoot!.activeElement?.textContent?.trim()).toBeTruthy());
			click(dialog, 'button:last-child');
			await done;
			expect(serverDocument('notes', 'scratch')?.text).toBe('My changes');
			expect(statuses()[0]).toMatchObject({ message: '#doc_saved' });
			expect(documentsOf(app).dirty.get()).toBe(false);
		});

		it('reloads it, and loses the changes, when the user says so', async () => {
			const done = run('Save');
			const dialog = await modal('gw-document-conflict');
			click(dialog, 'button:nth-child(2)');
			await done;
			expect(editor.getText()).toBe('Their changes');
			expect(documentsOf(app).dirty.get()).toBe(false);
			expect(toasts()).toHaveLength(0);
		});

		it('keeps everything when the user cancels', async () => {
			const done = run('Save');
			const dialog = await modal('gw-document-conflict');
			await vi.waitFor(() =>
				expect(dialog.shadowRoot!.activeElement).toBe(dialog.shadowRoot!.querySelector('button.cancel')),
			);
			click(dialog, 'button.cancel');
			await done;
			expect(editor.getText()).toBe('My changes');
			expect(serverDocument('notes', 'scratch')?.text).toBe('Their changes');
			expect(documentsOf(app).dirty.get()).toBe(true);
			expect(toasts()).toHaveLength(0);
		});
	});
});

describe('Discard changes', () => {
	it('is only there while the text has unsaved changes', async () => {
		const seen: boolean[] = [];
		const stop = app.commands
			.isAvailable('Gw.Command.Document.Discard', editor.element)
			.subscribe((value) => seen.push(value));
		await vi.waitFor(() => expect(seen.at(-1)).toBe(false));
		editor.setText('A change');
		await vi.waitFor(() => expect(seen.at(-1)).toBe(true));
		stop();
	});

	it('asks, and then goes back to the saved text', async () => {
		await documentsOf(app).open('notes', 'scratch');
		const saved = editor.getText();
		editor.setText('A change');
		const first = run('Discard');
		await answerConfirm('cancel');
		await first;
		expect(editor.getText()).toBe('A change');

		const second = run('Discard');
		await answerConfirm('confirm');
		await second;
		expect(editor.getText()).toBe(saved);
		expect(listDrafts()).toEqual([]);
	});

	it('reports a document that cannot be read again, and keeps the changes', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('A change');
		storage.failing = true;
		const done = run('Discard');
		await answerConfirm('confirm');
		await done;
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(editor.getText()).toBe('A change');
	});
});

describe('a delete that another document overtakes', () => {
	it('leaves the other document open', async () => {
		await documentsOf(app).open('notes', 'scratch');
		storage.delay = 200;
		const done = run('Delete');
		await answerConfirm('confirm');
		// The delete is on its way to the storage.
		await new Promise((resolve) => setTimeout(resolve, 50));
		storage.delay = 0;
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		await done;
		expect(documentsOf(app).state.get().id).toBe('2008-03-09-an-old-post');
	});
});

describe('a question about a document that was left meanwhile', () => {
	it('discards and deletes nothing', async () => {
		for (const command of ['Discard', 'Delete'] as const) {
			await documentsOf(app).open('notes', 'scratch');
			editor.setText('A change');
			const done = run(command);
			await vi.waitFor(() => expect(app.modals.entries.get()).toHaveLength(1));
			await documentsOf(app).open('blog', '2008-03-09-an-old-post');
			editor.setText('Other change');
			await answerConfirm('confirm');
			await done;
			expect(editor.getText()).toBe('Other change');
			expect(serverDocument('blog', '2008-03-09-an-old-post')).toBeDefined();
			documentsOf(app).newDocument('notes');
		}
	});

	it('saves nothing under the filename of another text', async () => {
		editor.setText('One');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		documentsOf(app).newDocument('notes', 'Two');
		app.modals.entries.get()[0]!.close({ collection: 'notes', id: 'one' });
		await done;
		expect(dialog).toBeDefined();
		expect(serverDocument('notes', 'one')).toBeUndefined();
	});

	it.each(['button:last-child', 'button:nth-child(2)'])('leaves a conflict answer (%s) unused', async (button) => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('My changes');
		serverDocument('notes', 'scratch')!.version += 1;
		const done = run('Save');
		const dialog = await modal('gw-document-conflict');
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		editor.setText('Other change');
		click(dialog, button);
		await done;
		expect(editor.getText()).toBe('Other change');
		expect(toasts()).toHaveLength(0);
	});

	it('reports a new document that cannot be started', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		editor.setText('Precious');
		await run('New');
		expect(toasts()[0]).toMatchObject({ color: 'danger' });
		expect(editor.getText()).toBe('Precious');
		full.mockRestore();
	});
});

describe('Delete', () => {
	it('is only there while a saved document is open', async () => {
		const seen: boolean[] = [];
		const stop = app.commands
			.isAvailable('Gw.Command.Document.Delete', editor.element)
			.subscribe((value) => seen.push(value));
		await vi.waitFor(() => expect(seen.at(-1)).toBe(false));
		expect(await run('Delete')).toBe(false);
		await documentsOf(app).open('notes', 'scratch');
		await vi.waitFor(() => expect(seen.at(-1)).toBe(true));
		documentsOf(app).newDocument('notes');
		await vi.waitFor(() => expect(seen.at(-1)).toBe(false));
		stop();
	});

	it('deletes the open document after the user confirms, and puts a new one in the editor', async () => {
		await documentsOf(app).open('notes', 'scratch');
		const done = run('Delete');
		await answerConfirm('confirm');
		await done;
		expect(serverDocument('notes', 'scratch')).toBeUndefined();
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes' });
		expect(documentsOf(app).state.get().id).toBeUndefined();
		expect(editor.getText()).toBe('');
		expect(statuses()[0]).toMatchObject({ message: '#doc_deleted', color: 'positive' });
		expect(toasts()).toHaveLength(0);
	});

	it('asks first, in a danger question, and keeps the document when the user cancels', async () => {
		await documentsOf(app).open('notes', 'scratch');
		const done = run('Delete');
		const confirm = await modal('gw-confirm-modal');
		expect(confirm.shadowRoot!.querySelector('button.confirm')?.textContent?.trim()).toBe('Delete');
		await answerConfirm('cancel');
		await done;
		expect(serverDocument('notes', 'scratch')).toBeDefined();
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes', id: 'scratch' });
		expect(editor.getText()).toBe('Just some text.\n');
		expect(statuses()).toHaveLength(0);
	});

	it('reports a document that changed on the server, and keeps it', async () => {
		await documentsOf(app).open('notes', 'scratch');
		serverDocument('notes', 'scratch')!.version += 1;
		const done = run('Delete');
		await answerConfirm('confirm');
		await done;
		expect(serverDocument('notes', 'scratch')).toBeDefined();
		expect(documentsOf(app).state.get()).toMatchObject({ id: 'scratch' });
		expect(toasts()[0]).toMatchObject({ color: 'danger' });
		expect(statuses()).toHaveLength(0);
	});

	it('reports a storage that fails, and keeps the document open', async () => {
		await documentsOf(app).open('notes', 'scratch');
		const done = run('Delete');
		await answerConfirm('confirm');
		storage.failing = true;
		await done;
		storage.failing = false;
		expect(serverDocument('notes', 'scratch')).toBeDefined();
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(documentsOf(app).state.get()).toMatchObject({ id: 'scratch' });
	});
});
