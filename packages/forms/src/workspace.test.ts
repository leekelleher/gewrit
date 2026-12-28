import { peek } from '@gewrit/core';
import type { GwAnyManifest, GwAppElement } from '@gewrit/core';
import { appHost, deepQuery, documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import type { FakeStorage } from '@gewrit/test-utils';
import { extensions as documents } from '@gewrit/documents/extension';
import { extensions as textarea } from '@gewrit/text/extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { extensions as forms } from './extension.ts';
import type { GwContentTypeProperty } from './types.ts';
import type { GwFormWorkspaceElement } from './workspace.element.ts';

const field = (key: string, editor: string, settings: object = {}): GwContentTypeProperty => ({
	key,
	label: key,
	propertyEditor: `Gw.PropertyEditor.${editor}`,
	...settings,
});

const review: GwAnyManifest = {
	type: 'contentType',
	alias: 'Test.ContentType.Review',
	name: 'Review',
	meta: {
		collection: 'reviews',
		label: 'review',
		filename: '{seen}-{title}',
		properties: [
			field('title', 'Text'),
			field('summary', 'MultilineText'),
			field('minutes', 'Number', { min: 1 }),
			field('seen', 'Date'),
			field('again', 'YesNo'),
			field('genre', 'Choice', { options: ['drama', { value: 'sf', label: 'Science fiction' }] }),
			field('tags', 'Tags'),
			field('rating', 'Rating'),
		],
	},
};

const TEXT = `---
title: Dune # the film
seen: 2026-12-20
unknown: 1
---

Sand.
`;

let app: GwAppElement;
let storage: FakeStorage;

beforeEach(async () => {
	storage = fakeStorage();
	storage.store.set('reviews', new Map([['dune', { text: TEXT, version: 1 }]]));
	app = await mountApp(...textarea, ...storage.extensions, ...documents, ...forms, review);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
});

afterEach(() => {
	unmountApps();
});

const text = () => documentsOf(app).text.get();
const workspace = () => deepQuery<GwFormWorkspaceElement>(app.shadowRoot!, 'gw-form-workspace');

/** An element of the form, through the shadow roots. */
const find = <T extends Element = HTMLInputElement>(selector: string) =>
	vi.waitFor(() => {
		const found = deepQuery<T>(workspace()!.shadowRoot!, selector);
		expect(found).not.toBeNull();
		return found!;
	});

const body = () => find<HTMLTextAreaElement>('textarea[name="text"]');
const input = (label: string) => find(`[aria-label="${label}"]`);

/** Open the review, and wait until the form shows it. */
async function open(id = 'dune'): Promise<void> {
	await documentsOf(app).open('reviews', id);
	await vi.waitFor(async () => expect((await body()).value).not.toBe(''));
	await vi.waitFor(async () => expect((await input('title')).value).not.toBe(''));
}

function type(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
	element.value = value;
	element.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
}

describe('the form workspace', () => {
	it('shows the fields and the body of a document with a content type', async () => {
		await open();
		expect((await input('title')).value).toBe('Dune');
		expect((await input('seen')).value).toBe('2026-12-20');
		expect((await body()).value).toBe('Sand.\n');
		expect(documentsOf(app).dirty.get()).toBe(false);
		expect(text()).toBe(TEXT);
	});

	it('takes the place of the text workspace', async () => {
		await open();
		await vi.waitFor(() => expect(deepQuery(app.shadowRoot!, 'gw-form-workspace')).not.toBeNull());
		expect(deepQuery(app.shadowRoot!, 'gw-text-workspace')).toBeNull();
	});

	it('writes each field into the front matter, and leaves the rest', async () => {
		await open();
		type(await input('title'), 'Dune, part two');
		type(await input('summary'), 'Long.');
		type(await input('minutes'), '166');
		(await input('again')).click();
		const genre = await find<HTMLSelectElement>('select');
		genre.value = 'sf';
		genre.dispatchEvent(new Event('change'));
		(await input('4 / 5')).click();
		expect(text()).toBe(
			TEXT.replace('title: Dune', 'title: Dune, part two').replace(
				'unknown: 1\n',
				'unknown: 1\nsummary: Long.\nminutes: 166\nagain: true\ngenre: sf\nrating: 4\n',
			),
		);
		expect(documentsOf(app).dirty.get()).toBe(true);
	});

	it('removes the key of a field that is emptied', async () => {
		await open();
		type(await input('title'), '');
		(await input('again')).click();
		(await input('again')).click();
		(await input('3 / 5')).click();
		(await input('3 / 5')).click();
		expect(text()).toBe(
			TEXT.replace('title: Dune # the film\n', '').replace('unknown: 1\n', 'unknown: 1\nagain: false\n'),
		);
		(await input('3 / 5')).click();
		(await input('3 / 5')).focus();
		await userEvent.keyboard('{Delete}');
		expect(text()).not.toContain('rating');
	});

	it('adds and removes tags', async () => {
		await open();
		const tags = await input('tags');
		tags.focus();
		await userEvent.keyboard('sand{Enter}space,');
		await vi.waitFor(() => expect(text()).toContain('tags:\n  - sand\n  - space\n'));
		await userEvent.keyboard('{Backspace}');
		expect(text()).toContain('tags:\n  - sand\n---');
		type(tags, 'worms');
		tags.dispatchEvent(new Event('change'));
		tags.value = 'worms';
		tags.dispatchEvent(new Event('change'));
		await vi.waitFor(() => expect(text()).toContain('  - sand\n  - worms\n---'));
		(await find<HTMLButtonElement>('[aria-label="Remove sand"]')).click();
		await vi.waitFor(async () => (await find<HTMLButtonElement>('[aria-label="Remove worms"]')).click());
		expect(text()).toBe(TEXT);
	});

	it('writes the body below the front matter', async () => {
		await open();
		type(await body(), 'Spice.\n');
		expect(text()).toBe(TEXT.replace('Sand.', 'Spice.'));
	});

	it('shows a value that the field cannot show as it is, until it is replaced', async () => {
		storage.store.get('reviews')!.set('odd', { text: '---\ntitle: Odd\nrating: great\n---\n\nx\n', version: 1 });
		await open('odd');
		const raw = await find<HTMLPreElement>('pre');
		expect(raw.textContent).toBe('great');
		(await find<HTMLButtonElement>('.odd button')).click();
		expect(text()).toBe('---\ntitle: Odd\n---\n\nx\n');
		await input('4 / 5');
	});

	it('shows a choice that is not one of the options', async () => {
		storage.store.get('reviews')!.set('other', { text: '---\ntitle: O\ngenre: western\n---\n\nx\n', version: 1 });
		await open('other');
		await vi.waitFor(async () => expect((await find<HTMLSelectElement>('select')).value).toBe('western'));
	});

	it('suggests a filename from the fields', async () => {
		await open();
		expect(documentsOf(app).view.get()!.suggestId!()).toBe('2026-12-20-dune');
	});

	it('makes the focused input the editor of the app, except a field that takes no text', async () => {
		await open();
		const title = await input('title');
		title.focus();
		title.setSelectionRange(0, 0);
		const editor = app.textInput.current.get()!;
		expect(editor.getText()).toBe('Dune');
		editor.replaceSelection('The ');
		expect(text()).toContain('title: The Dune # the film');
		expect(editor.text.get()).toBe('The Dune');
		(await input('seen')).focus();
		expect(app.textInput.current.get()).toBeUndefined();
		(await body()).focus();
		expect(app.textInput.current.get()!.getText()).toBe('Sand.\n');
		(await input('summary')).focus();
		const summary = app.textInput.current.get()!;
		summary.setText('All');
		summary.setSelection(0, 3);
		expect(summary.getSelection()).toEqual({ start: 0, end: 3 });
		expect(text()).toContain('summary: All');
	});

	it('writes the text without undo when the browser refuses', async () => {
		await open();
		(await input('title')).focus();
		vi.spyOn(document, 'execCommand').mockReturnValue(false);
		app.textInput.current.get()!.setSelection(0, 4);
		app.textInput.current.get()!.replaceSelection('Arrakis');
		expect(text()).toContain('title: Arrakis # the film');
		vi.restoreAllMocks();
	});

	it('keeps Tab and Enter from the keybindings, but not in the body', async () => {
		await open();
		const seen: string[] = [];
		const listen = (event: KeyboardEvent) => void seen.push(event.key);
		document.addEventListener('keydown', listen);
		(await input('title')).focus();
		await userEvent.keyboard('{Enter}{Tab}');
		expect(seen).toEqual([]);
		(await body()).focus();
		await userEvent.keyboard('{Enter}');
		expect(seen).toEqual(['Enter']);
		document.removeEventListener('keydown', listen);
	});

	it('shows the body of a content type without one, only when there is text', async () => {
		app.registry.unregister('Test.ContentType.Review');
		app.registry.register({
			...review,
			meta: { ...(review as { meta: object }).meta, body: false },
		} as GwAnyManifest);
		storage.store.get('reviews')!.set('bare', { text: '---\ntitle: Bare\n---\n', version: 1 });
		await documentsOf(app).open('reviews', 'bare');
		await vi.waitFor(async () => expect((await input('title')).value).toBe('Bare'));
		expect(deepQuery(workspace()!.shadowRoot!, '.body')).toBeNull();
		await open();
		expect((await body()).value).toBe('Sand.\n');
	});

	it('takes over a text from another place, and keeps the caret of the body', async () => {
		await open();
		const area = await body();
		area.focus();
		area.setSelectionRange(2, 2);
		documentsOf(app).view.get()!.setText(TEXT.replace('Dune', 'Arrakis').replace('Sand.', 'Spice.'), { keep: true });
		await vi.waitFor(async () => expect((await input('title')).value).toBe('Arrakis'));
		expect(area.value).toBe('Spice.\n');
		expect(area.selectionStart).toBe(2);
	});

	it('keeps one copy of a body that looks like front matter', async () => {
		storage.store.get('reviews')!.set('plain', { text: 'Sand.\n', version: 1 });
		await documentsOf(app).open('reviews', 'plain');
		await vi.waitFor(async () => expect((await body()).value).toBe('Sand.\n'));
		type(await body(), '---\nHello\n---\n');
		type(await body(), '---\nHello\n---\nx');
		expect(text()).toBe('---\n---\n\n---\nHello\n---\nx');
	});

	it('shows again a value that cannot be removed', async () => {
		storage.store.get('reviews')!.set('anchor', { text: '---\ntitle: &t Dune\nalso: *t\n---\n\nSand.\n', version: 1 });
		await open('anchor');
		type(await input('title'), '');
		expect((await input('title')).value).toBe('Dune');
		expect(text()).toContain('title: &t Dune');
	});

	it('shows broken front matter as text, with a message, until it is repaired', async () => {
		const broken = '---\ntitle: [\n---\nx\n';
		storage.store.get('reviews')!.set('broken', { text: broken, version: 1 });
		await documentsOf(app).open('reviews', 'broken');
		await vi.waitFor(() => expect(app.notifications.statuses.get()[0]?.data.message).toBe('#forms_broken'));
		await vi.waitFor(() => expect(workspace()).toBeNull());
		await vi.waitFor(() => expect(app.textInput.current.get()?.getText()).toBe(broken));
		expect(documentsOf(app).dirty.get()).toBe(false);
		await open();
		expect(workspace()).not.toBeNull();
	});

	it('switches to the text and back with its commands', async () => {
		await open();
		const main = appHost(app);
		await app.commands.execute('Gw.Command.Forms.EditAsText', main);
		await vi.waitFor(() => expect(workspace()).toBeNull());
		await vi.waitFor(() => expect(app.textInput.current.get()?.getText()).toBe(TEXT));
		app.textInput.current.get()!.setText(TEXT.replace('Dune', 'Arrakis'));
		await app.commands.execute('Gw.Command.Forms.EditAsForm', main);
		await vi.waitFor(async () => expect((await input('title')).value).toBe('Arrakis'));
		expect(documentsOf(app).dirty.get()).toBe(true);
	});

	it('leaves a collection without a content type in the editor', async () => {
		await open();
		await documentsOf(app).open('notes', 'scratch');
		await vi.waitFor(() => expect(workspace()).toBeNull());
		await vi.waitFor(() => expect(app.textInput.current.get()?.getText()).toBe('Just some text.\n'));
		expect(documentsOf(app).dirty.get()).toBe(false);
		peek(appHost(app), { message: 'x' });
	});

	it('puts the focus of a saved document in its body', async () => {
		await open();
		(await input('title')).focus();
		documentsOf(app).view.get()!.focus();
		expect((await body()).matches(':focus')).toBe(true);
	});

	it('starts a new document in the first field', async () => {
		documentsOf(app).newDocument('reviews');
		const title = await input('title');
		await body();
		await vi.waitFor(() => expect(title.matches(':focus')).toBe(true));
		documentsOf(app).view.get()!.focus();
		expect(title.matches(':focus')).toBe(true);
		expect(text()).toBe('');
		expect(documentsOf(app).dirty.get()).toBe(false);
		type(await input('title'), 'New');
		type(await body(), 'Body');
		expect(text()).toBe('---\ntitle: New\n---\n\nBody');
	});

	it('shows a field whose editor is not there, and logs one that does not load', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		app.registry.unregister('Test.ContentType.Review');
		app.registry.registerMany([
			{
				type: 'propertyEditor',
				alias: 'Test.Broken',
				name: 'Broken',
				elementName: 'x-broken',
				element: () => Promise.reject(new Error('no')),
			},
			{
				type: 'contentType',
				alias: 'Test.ContentType.Other',
				name: 'Other',
				meta: {
					collection: 'reviews',
					label: 'other',
					properties: [field('a', 'Nothing'), { key: 'b', label: 'b', propertyEditor: 'Test.Broken' }],
				},
			},
		]);
		await documentsOf(app).open('reviews', 'dune');
		await vi.waitFor(async () => expect((await find('.odd p')).textContent).toContain('cannot show'));
		await vi.waitFor(() => expect(error).toHaveBeenCalled());
		expect(documentsOf(app).view.get()!.suggestId!()).toBe('');
		error.mockRestore();
	});

	it('focuses the editor of a field from its label', async () => {
		await open();
		const row = await find<HTMLElement>('gw-form-field');
		row.shadowRoot!.querySelector('span')!.click();
		await vi.waitFor(async () => expect((await input('title')).matches(':focus')).toBe(true));
	});
});
