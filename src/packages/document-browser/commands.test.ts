import type { GwAppElement, GwEditorApi, GwNotificationElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { deepQuery, mockServerApi, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as storageHttp } from '../storage-http/index.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as documentBrowser } from './index.ts';

const MOD = /mac|iphone|ipad/i.test(navigator.platform) ? 'Meta' : 'Control';

let app: GwAppElement;
let editor: GwEditorApi;
let server: ReturnType<typeof mockServerApi>;

beforeEach(async () => {
	server = mockServerApi();
	app = await mountApp(...textarea, ...storageHttp, ...documentBrowser);
	// The engine loads lazily.
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
});

afterEach(() => {
	unmountApps();
	server.restore();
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

const serverDocument = (collection: string, id: string) => server.store.collection(collection)!.documents.get(id);

describe('Browse', () => {
	it('lists the collections and the documents, and opens the one the user picks', async () => {
		const done = run('Browse');
		const drawer = await modal('gw-document-browser');
		const ids = () =>
			[...drawer.shadowRoot!.querySelectorAll('li button')].map((b) =>
				[...b.childNodes]
					.filter((node) => node.nodeType === Node.TEXT_NODE)
					.map((node) => node.textContent)
					.join('')
					.trim(),
			);
		await vi.waitFor(() =>
			expect(ids()).toEqual(['2026-09-02-hello-gewrit', '2025-01-15-no-title', '2008-03-09-an-old-post']),
		);
		expect([...drawer.shadowRoot!.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Blog', 'Notes']);
		expect(drawer.shadowRoot!.querySelector('small')?.textContent).toBe('Hello, Gewrit');

		drawer.shadowRoot!.querySelectorAll<HTMLElement>('li button')[2]!.click();
		expect(await done).toBe(true);
		expect(editor.getText()).toContain('An old post');
		expect(app.documents.state.get()).toMatchObject({ collection: 'blog', id: '2008-03-09-an-old-post' });
		expect(app.modals.entries.get()).toHaveLength(0);
	});

	it('starts in the filter, and filters by id and title', async () => {
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		const input = drawer.shadowRoot!.querySelector('input')!;
		expect(drawer.shadowRoot!.activeElement).toBe(input);

		await userEvent.keyboard('old post');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(1));
		await userEvent.clear(input);
		await userEvent.keyboard('NO-TITLE');
		await vi.waitFor(() =>
			expect(drawer.shadowRoot!.querySelector('li button')?.textContent).toContain('2025-01-15-no-title'),
		);
		await userEvent.clear(input);
		await userEvent.keyboard('nothing matches');
		await vi.waitFor(() => expect(drawer.shadowRoot!.textContent).toContain('No documents.'));
	});

	it('shows an empty list when there are no collections', async () => {
		vi.spyOn(app.documents, 'collections').mockResolvedValue([]);
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.textContent).toContain('No documents.'));
	});

	it('shows another collection', async () => {
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		const select = drawer.shadowRoot!.querySelector('select')!;
		select.value = 'notes';
		select.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(1));
		expect(drawer.shadowRoot!.querySelector('li button')?.textContent).toContain('scratch');
	});

	it('marks the document that is open, and starts in its collection', async () => {
		await app.documents.open('notes', 'scratch');
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelector('li button')).not.toBeNull());
		expect(drawer.shadowRoot!.querySelector('select')!.value).toBe('notes');
		expect(drawer.shadowRoot!.querySelector('li button')!.getAttribute('aria-current')).toBe('true');
	});

	it('does not reload the document that is open', async () => {
		await app.documents.open('notes', 'scratch');
		const read = vi.spyOn(app.documents, 'open');
		const done = run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelector('li button')).not.toBeNull());
		drawer.shadowRoot!.querySelector<HTMLElement>('li button')!.click();
		await done;
		expect(read).not.toHaveBeenCalled();
	});

	it('closes when the command runs again, which is what the shortcut does', async () => {
		const done = run('Browse');
		await modal('gw-document-browser');
		await run('Browse');
		await done;
		expect(app.modals.entries.get()).toHaveLength(0);
	});

	it('closes with Escape, and gives the focus back to the editor', async () => {
		const done = run('Browse');
		await modal('gw-document-browser');
		await userEvent.keyboard('{Escape}');
		await done;
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(editor.element.shadowRoot!.activeElement).not.toBeNull();
	});

	it('opens with the shortcut', async () => {
		await userEvent.keyboard(`{${MOD}>}{Shift>}k{/Shift}{/${MOD}}`);
		await modal('gw-document-browser');
	});

	it('asks before it replaces unsaved changes', async () => {
		await app.documents.open('notes', 'scratch');
		editor.setText('My unsaved text');
		const done = run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(1));
		const select = drawer.shadowRoot!.querySelector('select')!;
		select.value = 'blog';
		select.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		drawer.shadowRoot!.querySelector<HTMLElement>('li button')!.click();

		await answerConfirm('cancel');
		await done;
		expect(editor.getText()).toBe('My unsaved text');
		expect(app.documents.state.get().id).toBe('scratch');
	});

	it('replaces unsaved changes when the user agrees', async () => {
		await app.documents.open('notes', 'scratch');
		editor.setText('My unsaved text');
		const done = run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelector('li button')).not.toBeNull());
		// Another document of the same collection: add one to the server.
		await app.documents.collections();
		drawer.shadowRoot!.querySelector<HTMLElement>('li button')!.click();
		await done;
		// "scratch" is the open document, so nothing was asked and nothing changed.
		expect(editor.getText()).toBe('My unsaved text');

		const again = run('Browse');
		const second = await modal('gw-document-browser');
		await vi.waitFor(() => expect(second.shadowRoot!.querySelector('li button')).not.toBeNull());
		const select = second.shadowRoot!.querySelector('select')!;
		select.value = 'blog';
		select.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(second.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		second.shadowRoot!.querySelector<HTMLElement>('li button')!.click();
		await answerConfirm('confirm');
		await again;
		expect(app.documents.state.get()).toMatchObject({ collection: 'blog', id: '2026-09-02-hello-gewrit' });
		expect(editor.getText()).toContain('The first post.');
	});

	it('says so when a document cannot be opened', async () => {
		const done = run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		server.store.collection('blog')!.documents.delete('2026-09-02-hello-gewrit');
		drawer.shadowRoot!.querySelector<HTMLElement>('li button')!.click();
		await done;
		expect(toasts()).toHaveLength(1);
		expect(toasts()[0]).toMatchObject({ message: 'Document not found', color: 'danger' });
	});

	it('shows the error when the documents cannot be listed', async () => {
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() =>
			expect(drawer.shadowRoot!.querySelector('.error')?.textContent).toContain('Could not reach the server.'),
		);
		expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
	});

	it('shows the error when a collection cannot be listed', async () => {
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		const select = drawer.shadowRoot!.querySelector('select')!;
		server.store.collection('notes');
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		select.value = 'notes';
		select.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelector('.error')).not.toBeNull());
	});

	it('keeps the list of the collection the user chose last', async () => {
		void run('Browse');
		const drawer = await modal('gw-document-browser');
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		const select = drawer.shadowRoot!.querySelector('select')!;
		select.value = 'notes';
		select.dispatchEvent(new Event('change'));
		select.value = 'blog';
		select.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(drawer.shadowRoot!.querySelectorAll('li')).toHaveLength(3);
	});
});

describe('New', () => {
	it('starts a document with front matter, and the caret after "title: "', async () => {
		await run('New');
		const text = editor.getText();
		expect(text).toMatch(/^---\ntitle: \ndate: \d{4}-\d{2}-\d{2}\nslug: \ntags: \n---\n\n$/);
		expect(editor.getSelection()).toEqual({ start: 11, end: 11 });
		expect(editor.element.shadowRoot!.activeElement).not.toBeNull();
		expect(app.documents.dirty.get()).toBe(false);
	});

	it('uses the collection of the open document', async () => {
		await app.documents.open('notes', 'scratch');
		await run('New');
		expect(app.documents.state.get()).toMatchObject({ collection: 'notes' });
		expect(app.documents.state.get().id).toBeUndefined();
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
		const state = app.documents.state.get();
		await app.commands.execute('Gw.Command.Document.New', app);
		expect(app.documents.state.get()).toBe(state);
	});
});

describe('Save', () => {
	it('says there is nothing to save when a saved document has not changed', async () => {
		await app.documents.open('notes', 'scratch');
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: '#doc_no_changes' });
		expect(serverDocument('notes', 'scratch')!.version).toBe(1);
	});

	it('saves the changes of a saved document', async () => {
		await app.documents.open('notes', 'scratch');
		editor.setText('Changed text');
		await run('Save');
		expect(serverDocument('notes', 'scratch')).toMatchObject({ text: 'Changed text', version: 2 });
		expect(toasts()[0]).toMatchObject({ message: '#doc_saved', color: 'positive' });
		expect(app.documents.dirty.get()).toBe(false);
	});

	it('saves with the shortcut', async () => {
		await app.documents.open('notes', 'scratch');
		editor.setText('Changed text');
		await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
		await vi.waitFor(() => expect(serverDocument('notes', 'scratch')!.text).toBe('Changed text'));
	});

	it('creates a new document with the id from its front matter, and writes the slug into the text', async () => {
		await app.documents.open('blog', '2008-03-09-an-old-post');
		await run('New');
		editor.setText('---\ntitle: My new post\ndate: 2026-12-12\nslug: \ntags: \n---\n\nHello.');
		editor.setSelection(60, 60);
		await run('Save');
		const created = serverDocument('blog', '2026-12-12-my-new-post');
		expect(created?.text).toBe('---\ntitle: My new post\ndate: 2026-12-12\nslug: my-new-post\ntags: \n---\n\nHello.');
		expect(editor.getText()).toBe(created!.text);
		expect(editor.getSelection()).toEqual({ start: 60 + 'my-new-post'.length, end: 60 + 'my-new-post'.length });
		expect(app.documents.state.get()).toMatchObject({ collection: 'blog', id: '2026-12-12-my-new-post' });
		expect(toasts()[0]).toMatchObject({ message: '#doc_saved' });
	});

	it('keeps the caret where it was when it is before the slug', async () => {
		await app.documents.open('blog', '2008-03-09-an-old-post');
		await run('New');
		editor.setText('---\ntitle: My new post\ndate: 2026-12-12\nslug: \n---\n');
		editor.setSelection(5, 9);
		await run('Save');
		expect(editor.getSelection()).toEqual({ start: 5, end: 9 });
	});

	it('creates a new document when the front matter has the slug already', async () => {
		await app.documents.open('blog', '2008-03-09-an-old-post');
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
		expect(app.documents.state.get()).toMatchObject({ collection: 'notes', id: 'just-a-note' });
	});

	it('suggests the collection of the new document', async () => {
		await app.documents.open('notes', 'scratch');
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
		expect(server.store.collection('notes')!.documents.size).toBe(1);
		expect(toasts()).toHaveLength(0);
		expect(app.documents.state.get().id).toBeUndefined();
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
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		editor.setText('Just a note');
		void run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		dialog.shadowRoot!.querySelector('form')!.requestSubmit();
		expect(app.modals.entries.get()).toHaveLength(1);
	});

	it('asks for another id when the one from the front matter is taken, and keeps the text', async () => {
		await app.documents.open('notes', 'scratch');
		await run('New');
		const text = '---\ntitle: T\ndate: 2008-03-09\nslug: an-old-post\n---\n';
		app.documents.newDocument('blog', text);
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		expect(dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!.value).toBe('2008-03-09-an-old-post');
		expect(app.documents.state.get().id).toBeUndefined();
		expect(editor.getText()).toBe(text);

		const id = dialog.shadowRoot!.querySelector<HTMLInputElement>('#id')!;
		id.value = '2008-03-09-another';
		id.dispatchEvent(new Event('input'));
		click(dialog, 'button[type=submit]');
		await done;
		expect(serverDocument('blog', '2008-03-09-another')?.text).toBe(text);
		expect(toasts()[0]).toMatchObject({ message: '#doc_saved' });
	});

	it('says so when the user gives an id that is taken as well', async () => {
		await app.documents.open('notes', 'scratch');
		await run('New');
		app.documents.newDocument('blog', '---\ntitle: T\ndate: 2008-03-09\nslug: an-old-post\n---\n');
		const done = run('Save');
		const dialog = await modal('gw-document-save-as');
		await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('form')).not.toBeNull());
		click(dialog, 'button[type=submit]');
		await done;
		expect(toasts()[0]).toMatchObject({ color: 'danger' });
		expect(toasts()[0]!.message).toContain('already exists');
		expect(app.documents.state.get().id).toBeUndefined();
	});

	it('does not save twice when it runs again before the first save is done', async () => {
		await app.documents.open('notes', 'scratch');
		editor.setText('Changed text');
		const save = vi.spyOn(app.documents, 'save');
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
		await app.documents.open('notes', 'scratch');
		editor.setText('Changed text');
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: 'Could not reach the server.', color: 'danger' });
		expect(app.documents.dirty.get()).toBe(true);
	});

	it('reports a failed create of a new document, and does not ask for another id', async () => {
		await app.documents.open('notes', 'scratch');
		await run('New');
		const text = '---\ntitle: T\ndate: 2026-12-12\nslug: given\n---\n';
		app.documents.newDocument('blog', text);
		window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
		await run('Save');
		expect(toasts()[0]).toMatchObject({ message: 'Could not reach the server.', color: 'danger' });
		expect(app.modals.entries.get()).toHaveLength(0);
		expect(editor.getText()).toBe(text);
	});

	it('reports an error that is not a storage error, and logs it', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		await app.documents.open('notes', 'scratch');
		editor.setText('Changed text');
		vi.spyOn(app.documents, 'save').mockRejectedValue('odd');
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
			await app.documents.open('notes', 'scratch');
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
			expect(toasts()[0]).toMatchObject({ message: '#doc_saved' });
			expect(app.documents.dirty.get()).toBe(false);
		});

		it('reloads it, and loses the changes, when the user says so', async () => {
			const done = run('Save');
			const dialog = await modal('gw-document-conflict');
			click(dialog, 'button:nth-child(2)');
			await done;
			expect(editor.getText()).toBe('Their changes');
			expect(app.documents.dirty.get()).toBe(false);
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
			expect(app.documents.dirty.get()).toBe(true);
			expect(toasts()).toHaveLength(0);
		});
	});
});

describe('the toolbar', () => {
	it('has a button for each command, with a label', async () => {
		await vi.waitFor(() => {
			const labels = [
				...app.shadowRoot!.querySelector('nav gw-extension-slot')!.shadowRoot!.querySelectorAll('gw-toolbar-button'),
			].map((button) => button.shadowRoot?.querySelector('button')?.getAttribute('aria-label'));
			expect(labels).toEqual(['Documents', 'New document', 'Save']);
		});
	});

	it('runs the command of a button', async () => {
		await vi.waitFor(() => expect(deepQuery(app.shadowRoot!, 'gw-toolbar-button')).not.toBeNull());
		const buttons = [
			...app.shadowRoot!.querySelector('nav gw-extension-slot')!.shadowRoot!.querySelectorAll('gw-toolbar-button'),
		];
		await vi.waitFor(() => expect(buttons[1]!.shadowRoot?.querySelector('button')?.disabled).toBe(false));
		buttons[1]!.shadowRoot!.querySelector('button')!.click();
		await vi.waitFor(() => expect(editor.getText()).toContain('title: '));
	});
});
