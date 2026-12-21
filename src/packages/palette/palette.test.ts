import { State } from '@gewrit/core';
import type { GwAppElement, GwEditorApi, GwManifest, GwPaletteRow, GwPaletteSourceApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensions as documentBrowser } from '../document-browser/index.ts';
import { RECENT_KEY } from '../document-browser/recent.ts';
import { fakeStorage, mountApp, settle, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as utilities } from '../utilities/index.ts';
import { extensions as palette } from './index.ts';
import { RECENT_KEY as RECENT_COMMANDS_KEY } from './recent.ts';
import type { GwCommandPaletteElement } from './palette.element.ts';

const IS_MAC = /mac|iphone|ipad/i.test(navigator.platform);
const COMMANDS = 'Gw.Command.Palette.Commands';
const DOCUMENTS = 'Gw.Command.Palette.Documents';

/** The labels of the commands in the palette, in the order of the packages and of their manifests. */
const ALL_COMMANDS = [
	'Insert date and time',
	'Insert UUID',
	'Insert password',
	'Insert passphrase',
	'Encode to Base64',
	'Decode from Base64',
	'Sort lines',
	'Shuffle lines',
	'New document',
	'Save',
	'Command palette',
	'Open document',
];

let app: GwAppElement;
let editor: GwEditorApi;

beforeEach(async () => {
	localStorage.removeItem(RECENT_KEY);
	localStorage.removeItem(RECENT_COMMANDS_KEY);
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...utilities, ...fakeStorage().extensions, ...documentBrowser, ...palette);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem(RECENT_KEY);
	localStorage.removeItem(RECENT_COMMANDS_KEY);
	localStorage.removeItem('gewrit:settings');
	history.replaceState(null, '', `${location.pathname}${location.search}`);
});

/** Run a command of the palette, as a key or a button would. It settles when the palette is closed and the row ran. */
const run = (alias: string) => app.commands.execute(alias, editor.element);
const openCommands = () => run(COMMANDS);

const openPalettes = () => app.modals.entries.get().filter((entry) => entry.element.localName === 'gw-command-palette');

/** The palette, once it is open. */
const palette_ = () =>
	vi.waitFor(() => {
		expect(openPalettes()).toHaveLength(1);
		return openPalettes()[0]!.element as GwCommandPaletteElement;
	});

const input = (element: GwCommandPaletteElement) => element.renderRoot.querySelector('input')!;
const items = (element: GwCommandPaletteElement) => [
	...element.renderRoot.querySelectorAll<HTMLElement>('li[role="option"]'),
];
const headings = (element: GwCommandPaletteElement) =>
	[...element.renderRoot.querySelectorAll('.heading')].map((heading) => heading.textContent);
const labelOf = (item: Element) => item.querySelector('.label')!.textContent!.replace(/\s+/g, ' ').trim();
const labels = (element: GwCommandPaletteElement) => items(element).map(labelOf);
const selected = (element: GwCommandPaletteElement) =>
	items(element)
		.filter((li) => li.ariaSelected === 'true')
		.map(labelOf);

function type(element: GwCommandPaletteElement, text: string): void {
	input(element).value = text;
	input(element).dispatchEvent(new Event('input', { bubbles: true }));
}

const press = (element: GwCommandPaletteElement, key: string, init: KeyboardEventInit = {}) =>
	input(element).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));

/** Wait for the rows of the mode, with their translated labels. */
async function listed(element: GwCommandPaletteElement, expected: string[]) {
	await vi.waitFor(() => expect(labels(element)).toEqual(expected));
}

const deferred = <T>() => {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((done) => (resolve = done));
	return { promise, resolve };
};

/** A source for the palette, with the rows it gets from `rows`. */
const source = (
	alias: string,
	rows: GwPaletteSourceApi['rows'],
	meta: GwManifest['meta'] = {},
	weight = 0,
): GwManifest =>
	({
		type: 'paletteSource',
		alias,
		name: alias,
		weight,
		meta,
		api: async () => ({ default: { rows } }),
	}) as GwManifest;

const row = (label: string, extra: Partial<GwPaletteRow> = {}): GwPaletteRow => ({ label, run: () => {}, ...extra });

describe('the commands', () => {
	it('lists every command in the order of the manifests, with the icon and the shortcut', async () => {
		void run(COMMANDS);
		const element = await palette_();
		expect(input(element).value).toBe('>');
		await listed(element, ALL_COMMANDS);
		const uuid = items(element)[1]!;
		expect(uuid.querySelector('gw-icon')?.getAttribute('name')).toBe('hash');
		expect(uuid.querySelector('kbd')?.textContent).toMatch(/^(Ctrl|Cmd)\+K U$/);
		expect(items(element)[10]!.querySelector('kbd')?.textContent).toMatch(/^(Ctrl|Cmd)\+Shift\+P$/);
		expect(items(element)[11]!.querySelector('kbd')?.textContent).toMatch(/^(Ctrl|Cmd)\+P$/);
		expect(items(element)[8]!.querySelector('kbd')).toBeNull();
	});

	it('lists a command that has no label by its name', async () => {
		const run = () => ({ default: { execute() {} } });
		app.registry.registerMany([
			{ type: 'command', alias: 'Test.NoMeta', name: 'No meta', api: async () => run() },
			{ type: 'command', alias: 'Test.NoLabel', name: 'No label', meta: {}, api: async () => run() },
		]);
		void openCommands();
		const element = await palette_();
		await listed(element, [...ALL_COMMANDS, 'No meta', 'No label']);
		// A row without an icon keeps the room of one, so the labels line up.
		const noIcon = items(element).find((li) => labelOf(li) === 'No meta')!;
		expect(noIcon.querySelector('gw-icon')).toBeNull();
		expect(noIcon.querySelector('.no-icon')).not.toBeNull();
		openPalettes()[0]!.close();
	});

	it('lists the commands that were chosen last first, under their own heading, and the others after them', async () => {
		localStorage.setItem(
			RECENT_COMMANDS_KEY,
			JSON.stringify(['Gw.Command.Utilities.SortLines', 'Gone', 'Gw.Command.Document.Save']),
		);
		void openCommands();
		const element = await palette_();
		await listed(element, [
			'Sort lines',
			'Save',
			...ALL_COMMANDS.filter((label) => !['Sort lines', 'Save'].includes(label)),
		]);
		expect(headings(element)).toEqual(['Recently used', 'Other commands']);
		const groups = [...element.renderRoot.querySelectorAll('ul[role="group"]')];
		expect(groups.map((group) => group.querySelectorAll('[role="option"]').length)).toEqual([2, 10]);
		expect(groups[0]!.getAttribute('aria-labelledby')).toBe(element.renderRoot.querySelector('.heading')!.id);
		// A filter keeps the headings of the groups that still have rows.
		type(element, '>save');
		await listed(element, ['Save']);
		expect(headings(element)).toEqual(['Recently used']);
		openPalettes()[0]!.close();
	});

	it('has one list, "All commands", when no command was chosen yet', async () => {
		void openCommands();
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(headings(element)).toEqual(['All commands']);
		expect(element.renderRoot.querySelectorAll('ul[role="group"]')).toHaveLength(1);
		openPalettes()[0]!.close();
	});

	it('shows the heading of a group of any source, and shares it between the rows next to each other', async () => {
		app.registry.registerMany([
			source(
				'Test.Groups',
				async () => [
					row('A', { group: 'First' }),
					row('B', { group: 'First' }),
					row('C', { group: '#palette_empty', translate: true }),
					row('D'),
					row('E', { group: 'First' }),
				],
				{ prefix: '?' },
			),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['A', 'B', 'C', 'D', 'E']);
		expect(headings(element)).toEqual(['First', 'No matches.', 'First']);
		openPalettes()[0]!.close();
	});

	it('remembers the command that is chosen, and not one that did not run', async () => {
		editor.setText('b\na');
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		items(element)[6]!.click();
		await done;
		expect(JSON.parse(localStorage.getItem(RECENT_COMMANDS_KEY)!)).toEqual(['Gw.Command.Utilities.SortLines']);

		app.registry.register({
			type: 'command',
			alias: 'Test.Fails',
			name: 'Fails',
			api: async () => ({ default: { execute: () => Promise.reject(new Error('Nope')) } }),
		});
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const again = run(COMMANDS);
		const second = await palette_();
		type(second, '>fails');
		await listed(second, ['Fails']);
		press(second, 'Enter');
		await again;
		error.mockRestore();
		expect(JSON.parse(localStorage.getItem(RECENT_COMMANDS_KEY)!)).toEqual(['Gw.Command.Utilities.SortLines']);
	});

	it('filters by the words of the query, in any order', async () => {
		void run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>lines sort');
		await listed(element, ['Sort lines']);
		type(element, '>base64');
		await listed(element, ['Encode to Base64', 'Decode from Base64']);
	});

	it('says when nothing matches', async () => {
		void run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>nothing like this');
		await vi.waitFor(() =>
			expect(element.renderRoot.querySelector('[role="status"]')?.textContent).toBe('No matches.'),
		);
		expect(labels(element)).toEqual([]);
	});

	it('runs the active row when Enter is pressed, and puts the focus in the editor', async () => {
		const focus = vi.spyOn(editor, 'focus');
		editor.setText('');
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>uuid');
		await listed(element, ['Insert UUID']);
		press(element, 'Enter');
		expect(await done).toBe(true);
		expect(openPalettes()).toHaveLength(0);
		expect(editor.getText()).toMatch(/^[0-9a-f]{8}-/);
		expect(focus).toHaveBeenCalled();
	});

	it('runs the row that is clicked', async () => {
		editor.setText('b\na');
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		items(element)[6]!.click();
		await done;
		expect(editor.getText()).toBe('a\nb');
	});

	it('makes the first row active, and the arrow keys move it round the list', async () => {
		void run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>lines');
		await listed(element, ['Sort lines', 'Shuffle lines']);
		expect(selected(element)).toEqual(['Sort lines']);
		expect(input(element).getAttribute('aria-activedescendant')).toBe('row-0');
		const down = press(element, 'ArrowDown');
		await element.updateComplete;
		expect(down).toBe(false);
		expect(selected(element)).toEqual(['Shuffle lines']);
		expect(input(element).getAttribute('aria-activedescendant')).toBe('row-1');
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Sort lines']);
		press(element, 'ArrowUp');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Shuffle lines']);
		press(element, 'ArrowUp');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Sort lines']);
	});

	it('forgets the row the user moved to when the query changes', async () => {
		void run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Insert UUID']);
		type(element, '>');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Insert date and time']);
	});

	it('ignores the other keys, and the keys of an input method', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(press(element, 'a')).toBe(true);
		press(element, 'Enter', { isComposing: true });
		press(element, 'ArrowDown', { isComposing: true });
		await element.updateComplete;
		expect(selected(element)).toEqual(['Insert date and time']);
		expect(openPalettes()).toHaveLength(1);
		openPalettes()[0]!.close();
		expect(await done).toBe(true);
	});

	it('does nothing for Enter and the arrow keys when no row matches', async () => {
		void run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>nothing like this');
		await listed(element, []);
		press(element, 'ArrowDown');
		press(element, 'Enter');
		expect(openPalettes()).toHaveLength(1);
	});

	it('closes without running anything when it is dismissed, and puts the focus in the editor', async () => {
		const focus = vi.spyOn(editor, 'focus');
		editor.setText('');
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		openPalettes()[0]!.close();
		expect(await done).toBe(true);
		expect(editor.getText()).toBe('');
		expect(focus).toHaveBeenCalled();
	});

	it('shows a command that cannot run now as dimmed, skips it, and does not run it', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		const disabled = () =>
			items(element)
				.filter((li) => li.ariaDisabled === 'true')
				.map(labelOf);
		expect(disabled()).toEqual([]);

		app.editor.current.set(undefined);
		await vi.waitFor(() => expect(disabled()).toHaveLength(10));
		expect(disabled()).not.toContain('Command palette');
		expect(disabled()).not.toContain('Open document');
		expect(disabled()).toContain('Sort lines');

		// The first row that can be chosen is active, and the arrow keys go round the rows that can be chosen.
		type(element, '>o');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Command palette']);
		items(element)
			.find((li) => labelOf(li) === 'Sort lines')!
			.click();
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Open document']);
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Command palette']);
		expect(openPalettes()).toHaveLength(1);

		app.editor.current.set(editor);
		await vi.waitFor(() => expect(disabled()).toEqual([]));
		openPalettes()[0]!.close();
		await done;
	});

	it('moves the active row when its command stops being enabled', async () => {
		const enabled = new State(true);
		app.registry.registerMany([source('Test.Source', async () => [row('A', { enabled }), row('B')], { prefix: '?' })]);
		void run(COMMANDS);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['A', 'B']);
		expect(selected(element)).toEqual(['A']);
		enabled.set(false);
		await element.updateComplete;
		expect(selected(element)).toEqual(['B']);
	});

	it('runs a row that opens the palette again, also when there is no editor', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		app.editor.current.set(undefined);
		type(element, '>open doc');
		await listed(element, ['Open document']);
		press(element, 'Enter');
		// The row runs after the first palette closed: it opens the palette for documents.
		await vi.waitFor(() => expect(openPalettes()).toHaveLength(1));
		expect(input(await palette_()).value).toBe('');
		openPalettes()[0]!.close();
		await done;
	});
});

describe('the documents', () => {
	it('lists the documents with their titles, and opens the one that is chosen', async () => {
		const done = run(DOCUMENTS);
		const element = await palette_();
		expect(input(element).value).toBe('');
		await listed(element, [
			'Hello, Gewrit blog/2026-09-02-hello-gewrit',
			'2025-01-15-no-title blog/2025-01-15-no-title',
			'An old post blog/2008-03-09-an-old-post',
			'scratch notes/scratch',
		]);
		expect(items(element)[0]!.querySelector('gw-icon')?.getAttribute('name')).toBe('file');
		type(element, 'blog old');
		await listed(element, ['An old post blog/2008-03-09-an-old-post']);
		press(element, 'Enter');
		await done;
		expect(app.documents.state.get()).toMatchObject({ collection: 'blog', id: '2008-03-09-an-old-post' });
		expect(editor.getText()).toContain('An old post');
	});

	it('shows the documents opened last first', async () => {
		await app.entryPoints.start();
		await app.documents.open('notes', 'scratch');
		await app.documents.open('blog', '2008-03-09-an-old-post');
		void run(DOCUMENTS);
		const element = await palette_();
		await vi.waitFor(() => expect(labels(element)[0]).toBe('scratch notes/scratch'));
		await app.entryPoints.stop();
		openPalettes()[0]!.close();
	});

	it('says so when the documents cannot be listed, and lists the others', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		app.registry.registerMany([
			source('Test.Broken', async () => Promise.reject(new Error('Nope')), {}, 5),
			source('Test.Fine', async () => [row('Fine')], {}, -5),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		await vi.waitFor(() =>
			expect(element.renderRoot.querySelector('[role="alert"]')?.textContent).toBe('Some results could not be loaded.'),
		);
		expect(labels(element)).toContain('Fine');
		expect(error).toHaveBeenCalledWith('The palette source "Test.Broken" failed.', expect.any(Error));
		error.mockRestore();
		openPalettes()[0]!.close();
	});
});

describe('the modes', () => {
	it('closes when the same key is used again, and switches when it is the other one', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(element.mode).toBe('>');

		await run(DOCUMENTS);
		expect(openPalettes()).toHaveLength(1);
		expect(element.mode).toBe('');
		expect(input(element).value).toBe('');
		await vi.waitFor(() => expect(labels(element)).toHaveLength(4));
		expect((element.renderRoot as ShadowRoot).activeElement).toBe(input(element));

		await run(COMMANDS);
		expect(element.mode).toBe('>');
		await run(COMMANDS);
		expect(openPalettes()).toHaveLength(0);
		expect(await done).toBe(true);
	});

	it('closes from the documents mode too', async () => {
		const done = run(DOCUMENTS);
		await palette_();
		await run(DOCUMENTS);
		expect(openPalettes()).toHaveLength(0);
		await done;
	});

	it('switches when the prefix is typed or deleted', async () => {
		void run(DOCUMENTS);
		const element = await palette_();
		await vi.waitFor(() => expect(labels(element)).toHaveLength(4));
		type(element, '>');
		await listed(element, ALL_COMMANDS);
		type(element, '');
		await vi.waitFor(() => expect(labels(element)).toHaveLength(4));
		openPalettes()[0]!.close();
	});

	it('takes the longest prefix that the query starts with', async () => {
		app.registry.registerMany([
			source('Test.One', async () => [row('One')], { prefix: '@' }),
			source('Test.Two', async () => [row('Two')], { prefix: '@@' }),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		await vi.waitFor(() => expect(labels(element)).toHaveLength(4));
		type(element, '@x');
		expect(element.mode).toBe('@');
		type(element, '@@x');
		expect(element.mode).toBe('@@');
		type(element, 'x@');
		expect(element.mode).toBe('');
		type(element, '@@');
		await listed(element, ['Two']);
		openPalettes()[0]!.close();
	});

	it('shares the list between the sources with the same prefix, in order of their weight', async () => {
		app.registry.registerMany([
			source('Test.Late', async () => [row('Late')], { prefix: '%' }, 1),
			source('Test.Early', async () => [row('B'), row('A')], { prefix: '%', sorted: true }, 9),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		type(element, '%');
		await listed(element, ['A', 'B', 'Late']);
		openPalettes()[0]!.close();
	});

	it('shows that the rows are loading, and then the rows', async () => {
		const rows = deferred<GwPaletteRow[]>();
		app.registry.registerMany([source('Test.Slow', () => rows.promise, { prefix: '?' })]);
		void run(DOCUMENTS);
		const element = await palette_();
		type(element, '?');
		await vi.waitFor(() => expect(element.renderRoot.querySelector('[role="status"]')?.textContent).toBe('Loading…'));
		// There is nothing to choose yet.
		press(element, 'ArrowDown');
		press(element, 'Enter');
		expect(openPalettes()).toHaveLength(1);
		rows.resolve([row('Slow')]);
		await listed(element, ['Slow']);
		expect(element.renderRoot.querySelector('[role="status"]')).toBeNull();
		openPalettes()[0]!.close();
	});

	it('translates the label of a row that asks for it, and shows the label of another as it is', async () => {
		app.registry.registerMany([
			source('Test.Terms', async () => [row('#palette_empty', { translate: true }), row('#palette_empty')], {
				prefix: '?',
			}),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['No matches.', '#palette_empty']);
		openPalettes()[0]!.close();
	});

	it('asks again when the sources change, and drops the rows that came too late', async () => {
		const slow = deferred<GwPaletteRow[]>();
		const stop = vi.fn();
		const enabled = { get: () => true, subscribe: () => stop };
		let calls = 0;
		app.registry.registerMany([
			source('Test.Old', async () => [row('Old', { enabled })]),
			source('Test.Late', () => (++calls === 1 ? slow.promise : Promise.resolve([row('Fresh')])), { prefix: '?' }),
		]);
		void run(DOCUMENTS);
		const element = await palette_();
		await vi.waitFor(() => expect(labels(element)).toContain('Old'));
		type(element, '?');
		await vi.waitFor(() => expect(calls).toBe(1));
		// A source arrives while the rows of the first ask are on their way.
		app.registry.register(source('Test.New', async () => [row('New')], { prefix: '?' }));
		await listed(element, ['Fresh', 'New']);
		expect(stop).toHaveBeenCalled();
		slow.resolve([row('Stale')]);
		await settle();
		expect(labels(element)).toEqual(['Fresh', 'New']);
		openPalettes()[0]!.close();
	});

	it('does not ask a source for its rows when the palette closed before the source loaded', async () => {
		const loaded = deferred<{ default: GwPaletteSourceApi }>();
		const rows = vi.fn(async () => [row('Never')]);
		app.registry.register({
			type: 'paletteSource',
			alias: 'Test.Lazy',
			name: 'Lazy',
			api: () => loaded.promise,
		} as GwManifest);
		const done = run(DOCUMENTS);
		await palette_();
		openPalettes()[0]!.close();
		await done;
		loaded.resolve({ default: { rows } });
		await settle();
		expect(rows).not.toHaveBeenCalled();
	});

	it('follows the rows that say whether they are enabled, and lets go of them when it goes away', async () => {
		const stop = vi.fn();
		const enabled = { get: () => true, subscribe: () => stop };
		app.registry.registerMany([source('Test.Follow', async () => [row('Follow', { enabled })], { prefix: '?' })]);
		void run(DOCUMENTS);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['Follow']);
		expect(stop).not.toHaveBeenCalled();
		openPalettes()[0]!.close();
		await vi.waitFor(() => expect(stop).toHaveBeenCalled());
	});
});

describe('the element', () => {
	const mountElement = async (data?: { query: string }) => {
		const element = document.createElement('gw-command-palette');
		element.data = data;
		app.renderRoot.querySelector('main')!.append(element);
		await element.updateComplete;
		return element;
	};

	it('starts with the query of its data, and follows new data', async () => {
		const element = await mountElement({ query: '>' });
		expect(element.query).toBe('>');
		element.data = { query: 'x' };
		await element.updateComplete;
		expect(element.query).toBe('x');
		element.data = undefined;
		await element.updateComplete;
		expect(element.query).toBe('');
		element.remove();
	});

	it('does not fail when a row is chosen outside the modal API', async () => {
		const element = await mountElement({ query: '>' });
		await vi.waitFor(() => expect(labels(element)).toEqual(ALL_COMMANDS));
		input(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		expect(() => items(element)[0]!.click()).not.toThrow();
		element.remove();
	});

	it('shows nothing outside an app', async () => {
		const element = document.createElement('gw-command-palette');
		document.body.append(element);
		await element.updateComplete;
		expect(labels(element)).toEqual([]);
		expect(element.mode).toBe('');
		element.remove();
	});
});

describe('the keys', () => {
	const press_ = (init: KeyboardEventInit) =>
		document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
	const mod = IS_MAC ? { metaKey: true } : { ctrlKey: true };

	it('open the palette for the commands with F1, and with Mod+Shift+P', async () => {
		press_({ key: 'F1' });
		const first = await palette_();
		expect(first.mode).toBe('>');
		openPalettes()[0]!.close();
		await settle();
		press_({ key: 'P', shiftKey: true, ...mod });
		expect((await palette_()).mode).toBe('>');
		openPalettes()[0]!.close();
	});

	it('open the palette for the documents with Mod+P, and keep the browser from printing', async () => {
		const event = new KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true, ...mod });
		document.body.dispatchEvent(event);
		expect((await palette_()).mode).toBe('');
		expect(event.defaultPrevented).toBe(true);
		openPalettes()[0]!.close();
	});
});
