import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { extensions as documents } from './extension.ts';
import { RECENT_KEY } from './recent.ts';

const IS_MAC = /mac|iphone|ipad/i.test(navigator.platform);
const OPEN = 'Gw.Command.Document.Open';

let app: GwAppElement;
let editor: GwTextInputApi;

beforeEach(async () => {
	localStorage.removeItem(RECENT_KEY);
	localStorage.removeItem('gewrit:recent-commands');
	app = await mountApp(...textarea, ...fakeStorage().extensions, ...documents);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	editor = app.textInput.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem(RECENT_KEY);
	localStorage.removeItem('gewrit:recent-commands');
	history.replaceState(null, '', `${location.pathname}${location.search}`);
});

const openPalettes = () => app.modals.entries.get().filter((entry) => entry.element.localName === 'gw-command-palette');

/** The palette, once it is open. */
const palette = () =>
	vi.waitFor(() => {
		expect(openPalettes()).toHaveLength(1);
		return openPalettes()[0]!.element as HTMLElementTagNameMap['gw-command-palette'];
	});

const labels = (element: HTMLElementTagNameMap['gw-command-palette']) =>
	[...element.renderRoot.querySelectorAll('li[role="option"] .label')].map((label) =>
		label.textContent!.replace(/\s+/g, ' ').trim(),
	);

/** Type into the search field of the palette. */
function type(element: HTMLElementTagNameMap['gw-command-palette'], text: string): void {
	const input = element.renderRoot.querySelector('input')!;
	input.value = text;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('the command that opens a document', () => {
	it('lists the documents with their titles, and opens the one that is chosen', async () => {
		const done = app.commands.execute(OPEN, editor.element);
		const element = await palette();
		await vi.waitFor(() =>
			expect(labels(element)).toEqual([
				'Hello, Gewrit blog/2026-09-02-hello-gewrit',
				'2025-01-15-no-title blog/2025-01-15-no-title',
				'An old post blog/2008-03-09-an-old-post',
				'scratch notes/scratch',
			]),
		);
		expect(element.renderRoot.querySelector('li[role="option"] gw-icon')?.getAttribute('name')).toBe('file');
		type(element, 'blog old');
		await vi.waitFor(() => expect(labels(element)).toEqual(['An old post blog/2008-03-09-an-old-post']));
		element.renderRoot
			.querySelector('input')!
			.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
		await done;
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'blog', id: '2008-03-09-an-old-post' });
		expect(editor.getText()).toContain('An old post');
	});

	it('shows the documents opened last first', async () => {
		await app.entryPoints.start();
		await documentsOf(app).open('notes', 'scratch');
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		void app.commands.execute(OPEN, editor.element);
		const element = await palette();
		await vi.waitFor(() => expect(labels(element)[0]).toBe('scratch notes/scratch'));
		await app.entryPoints.stop();
		openPalettes()[0]!.close();
	});

	it('has the key Mod+O, and keeps the browser from opening a file', async () => {
		const mod = IS_MAC ? { metaKey: true } : { ctrlKey: true };
		const event = new KeyboardEvent('keydown', { key: 'o', bubbles: true, cancelable: true, ...mod });
		document.body.dispatchEvent(event);
		expect((await palette()).mode).toBe('');
		expect(event.defaultPrevented).toBe(true);
		openPalettes()[0]!.close();
	});

	it('is listed in the commands, with its icon and its shortcut', async () => {
		void app.commands.execute('Gw.Command.Palette.Commands', editor.element);
		const element = await palette();
		await vi.waitFor(() => expect(labels(element)).toContain('Open document'));
		const row = [...element.renderRoot.querySelectorAll('li[role="option"]')].find((li) =>
			li.textContent!.includes('Open document'),
		)!;
		expect(row.querySelector('gw-icon')?.getAttribute('name')).toBe('search');
		expect(row.querySelector('kbd')?.textContent).toMatch(/^(Ctrl|Cmd)\+O$/);
		openPalettes()[0]!.close();
	});
});
