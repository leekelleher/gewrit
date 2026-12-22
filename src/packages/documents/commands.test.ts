import type { GwAppElement, GwEditorApi, GwNotificationElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { FakeStorage } from '../test-utils.ts';
import { documentsOf, FAKE_STORAGE_FAILURE, fakeStorage, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as documents } from './index.ts';

const MOD = /mac|iphone|ipad/i.test(navigator.platform) ? 'Meta' : 'Control';

let app: GwAppElement;
let editor: GwEditorApi;
let storage: FakeStorage;

beforeEach(async () => {
	storage = fakeStorage();
	app = await mountApp(...textarea, ...storage.extensions, ...documents);
	// The engine loads lazily.
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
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

describe('New', () => {
	it('starts a document with front matter, and the caret after "title: "', async () => {
		await run('New');
		const text = editor.getText();
		expect(text).toMatch(/^---\ntitle: \ndate: \d{4}-\d{2}-\d{2}\nslug: \ntags: \n---\n\n$/);
		expect(editor.getSelection()).toEqual({ start: 11, end: 11 });
		expect(editor.element.shadowRoot!.activeElement).not.toBeNull();
		expect(documentsOf(app).dirty.get()).toBe(false);
	});

	it('uses the collection of the open document', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes' });
		expect(documentsOf(app).state.get().id).toBeUndefined();
	});

	it('asks before it throws unsaved changes away', async () => {
		editor.setText('My unsaved text');
		const first = run('New');
		await answerConfirm('cancel');
		await first;
		expect(editor.getText()).toBe('My unsaved text');

		const second = run('New');
		await answerConfirm('confirm');
		await second;
		expect(editor.getText()).toContain('title: ');
	});

	it('does nothing without an editor', async () => {
		app.editor.current.set(undefined);
		const state = documentsOf(app).state.get();
		await app.commands.execute('Gw.Command.Document.New', app);
		expect(documentsOf(app).state.get()).toBe(state);
	});
});

describe('Save', () => {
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

	it('creates a new document with the id from its front matter, and writes the slug into the text', async () => {
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		await run('New');
		editor.setText('---\ntitle: My new post\ndate: 2026-12-12\nslug: \ntags: \n---\n\nHello.');
		editor.setSelection(60, 60);
		await run('Save');
		const created = serverDocument('blog', '2026-12-12-my-new-post');
		expect(created?.text).toBe('---\ntitle: My new post\ndate: 2026-12-12\nslug: my-new-post\ntags: \n---\n\nHello.');
		expect(editor.getText()).toBe(created!.text);
		expect(editor.getSelection()).toEqual({ start: 60 + 'my-new-post'.length, end: 60 + 'my-new-post'.length });
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'blog', id: '2026-12-12-my-new-post' });
		expect(statuses()[0]).toMatchObject({ message: '#doc_saved' });
	});

	it('keeps the caret where it was when it is before the slug', async () => {
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		await run('New');
		editor.setText('---\ntitle: My new post\ndate: 2026-12-12\nslug: \n---\n');
		editor.setSelection(5, 9);
		await run('Save');
		expect(editor.getSelection()).toEqual({ start: 5, end: 9 });
	});

	it('creates a new document when the front matter has the slug already', async () => {
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		await run('New');
		editor.setText('---\ntitle: T\ndate: 2026-12-12\nslug: given\n---\n');
		await run('Save');
		expect(serverDocument('blog', '2026-12-12-given')).toBeDefined();
	});

	it('asks for a collection and an id when the front matter has none', async () => {
		editor.setText('Just a note\nwith two lines');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('just-a-note');
		expect(dialog.shadowRoot!.activeElement).toBe(dialog.shadowRoot!.querySelector('#id'));

		dialog.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value = 'notes';
		click(dialog, 'button[type=submit]');
		await done;
		expect(serverDocument('notes', 'just-a-note')?.text).toBe('Just a note\nwith two lines');
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'notes', id: 'just-a-note' });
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

	it('asks when the front matter has a date and a title, but the collection is not known', async () => {
		editor.setText('---\ntitle: Hello\ndate: 2026-12-12\nslug: \n---\n');
		void run('Save');
		const dialog = await modal('gw-document-save-as');
		expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('2026-12-12-hello');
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

	it('asks for another id when the one from the front matter is taken, and keeps the text', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		const text = '---\ntitle: T\ndate: 2008-03-09\nslug: an-old-post\n---\n';
		documentsOf(app).newDocument('blog', text);
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('2008-03-09-an-old-post');
		expect(documentsOf(app).state.get().id).toBeUndefined();
		expect(editor.getText()).toBe(text);

		const id = dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!;
		id.value = '2008-03-09-another';
		id.dispatchEvent(new Event('input'));
		click(dialog, 'button[type=submit]');
		await done;
		expect(serverDocument('blog', '2008-03-09-another')?.text).toBe(text);
		expect(statuses()[0]).toMatchObject({ message: '#doc_saved' });
	});

	it('says so when the user gives an id that is taken as well', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		documentsOf(app).newDocument('blog', '---\ntitle: T\ndate: 2008-03-09\nslug: an-old-post\n---\n');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		click(dialog, 'button[type=submit]');
		await done;
		expect(toasts()[0]).toMatchObject({ color: 'danger' });
		expect(toasts()[0]!.message).toContain('already exists');
		expect(documentsOf(app).state.get().id).toBeUndefined();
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

	it('writes the slug into the text when the user keeps the id that came from the title', async () => {
		editor.setText('---\ntitle: My new post\ndate: 2026-12-12\nslug: \n---\n');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('2026-12-12-my-new-post');
		dialog.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value = 'blog';
		click(dialog, 'button[type=submit]');
		await done;
		const text = '---\ntitle: My new post\ndate: 2026-12-12\nslug: my-new-post\n---\n';
		expect(serverDocument('blog', '2026-12-12-my-new-post')?.text).toBe(text);
		expect(editor.getText()).toBe(text);
	});

	it('leaves the text alone when the user chooses another id than the one from the title', async () => {
		const text = '---\ntitle: My new post\ndate: 2026-12-12\nslug: \n---\n';
		editor.setText(text);
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll('option')).toHaveLength(2));
		const id = dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!;
		id.value = 'something-else';
		id.dispatchEvent(new Event('input'));
		dialog.shadowRoot!.querySelector<HTMLSelectElement>('#collection')!.value = 'blog';
		click(dialog, 'button[type=submit]');
		await done;
		expect(serverDocument('blog', 'something-else')?.text).toBe(text);
		expect(editor.getText()).toBe(text);
	});

	it('says so when the server cannot be reached, and keeps the changes', async () => {
		await documentsOf(app).open('notes', 'scratch');
		editor.setText('Changed text');
		storage.failing = true;
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(documentsOf(app).dirty.get()).toBe(true);
	});

	it('reports a failed create of a new document, and does not ask for another id', async () => {
		await documentsOf(app).open('notes', 'scratch');
		await run('New');
		const text = '---\ntitle: T\ndate: 2026-12-12\nslug: given\n---\n';
		documentsOf(app).newDocument('blog', text);
		storage.failing = true;
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: FAKE_STORAGE_FAILURE, color: 'danger' });
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(editor.getText()).toBe(text);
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
		app.editor.current.set(undefined);
		await app.commands.execute('Gw.Command.Document.Save', app);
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
		expect(editor.getText()).toContain('title: ');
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
