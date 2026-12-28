import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwAppElement } from '../app/app.element.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type {
	GwAnyManifest,
	GwHostArgs,
	GwPaletteRow,
	GwPaletteSourceApi,
} from '../extension-registry/manifest-types.ts';
import type { GwManifest } from '../extension-registry/manifest.ts';
import { select } from '../state/observable.ts';
import { State } from '../state/state.ts';
import { appHost, mount, settle, unmountAll } from '../test-utils.ts';
import { openPalette } from './open-palette.ts';
import type { GwCommandPaletteElement } from './palette.element.ts';
import { RECENT_KEY } from './recent.ts';

const IS_MAC = /mac|iphone|ipad/i.test(navigator.platform);
const COMMANDS = 'Gw.Command.Palette.Commands';
const OPEN_FILE = 'Test.Command.OpenFile';

/** The commands in the palette, in the order of their manifests. The palette's own command is not listed. */
const ALL_COMMANDS = [
	'Insert UUID',
	'Sort lines',
	'Shuffle lines',
	'Encode to Base64',
	'Decode from Base64',
	'Open file',
];

/** The commands that need an editor. */
const NEED_AN_EDITOR = ALL_COMMANDS.slice(0, 5);

let app: GwAppElement;
let host: HTMLElement;
let editor: GwTextInputApi;
let focus: ReturnType<typeof vi.fn>;
let ran: string[];

/** A command that needs an editor, as most of the commands of a package do. */
const needsEditor = (ctx: GwHostArgs) =>
	select(ctx.consume(GW_TEXT_INPUT_CONTEXT).current, (current) => current !== undefined);

const command = (label: string, icon?: string): GwAnyManifest => ({
	type: 'command',
	alias: `Test.Command.${label.replace(/\W/g, '')}`,
	name: label,
	meta: { label, icon },
	api: async () => ({ default: { execute: () => void ran.push(label), isEnabled: needsEditor } }),
});

beforeEach(async () => {
	localStorage.removeItem(RECENT_KEY);
	ran = [];
	app = await mount(new GwAppElement());
	host = document.createElement('div');
	appHost(app).append(host);
	focus = vi.fn();
	editor = { focus, text: new State(''), getText: () => '' } as unknown as GwTextInputApi;
	app.textInput.current.set(editor);
	app.registry.registerMany([
		{ ...command('Insert UUID', 'hash') },
		{
			type: 'keybinding',
			alias: 'Test.Keybinding.Uuid',
			name: 'uuid',
			meta: { key: 'Mod+K U', command: 'Test.Command.InsertUUID' },
		},
		command('Sort lines'),
		command('Shuffle lines'),
		command('Encode to Base64'),
		command('Decode from Base64'),
		// A command that opens the palette without a prefix, and runs without an editor.
		{
			type: 'command',
			alias: OPEN_FILE,
			name: 'Open file',
			meta: { label: 'Open file' },
			api: async () => ({ default: { execute: (ctx: GwHostArgs) => openPalette(ctx, '') } }),
		},
		source('Test.Plain', async () => [row('One'), row('Two'), row('Three'), row('Four')]),
	]);
});

afterEach(() => {
	unmountAll();
	localStorage.removeItem(RECENT_KEY);
});

/** Run a command, as a key or a button would. It settles when the palette is closed and the row ran. */
const run = (alias: string) => app.commands.execute(alias, host);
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
		// The command that opens the palette is not in the list, although the palette has its own manifest for it.
		expect(app.registry.get(COMMANDS)).toBeDefined();
		await listed(element, ALL_COMMANDS);
		const uuid = items(element)[0]!;
		expect(uuid.querySelector('gw-icon')?.getAttribute('name')).toBe('hash');
		expect(uuid.querySelector('kbd')?.textContent).toMatch(/^(Ctrl|Cmd)\+K U$/);
		expect(items(element)[1]!.querySelector('kbd')).toBeNull();
	});

	it('lists a command that has no label by its name', async () => {
		const noop = () => ({ default: { execute() {} } });
		app.registry.registerMany([
			{ type: 'command', alias: 'Test.NoMeta', name: 'No meta', api: async () => noop() },
			{ type: 'command', alias: 'Test.NoLabel', name: 'No label', meta: {}, api: async () => noop() },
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
		// A command that is gone, and the command that opens the palette, are left out of the recent ones.
		localStorage.setItem(
			RECENT_KEY,
			JSON.stringify(['Test.Command.Sortlines', 'Gone', COMMANDS, 'Test.Command.InsertUUID']),
		);
		void openCommands();
		const element = await palette_();
		await listed(element, [
			'Sort lines',
			'Insert UUID',
			...ALL_COMMANDS.filter((label) => !['Sort lines', 'Insert UUID'].includes(label)),
		]);
		expect(headings(element)).toEqual(['Recently used', 'Other commands']);
		const groups = [...element.renderRoot.querySelectorAll('ul[role="group"]')];
		expect(groups.map((group) => group.querySelectorAll('[role="option"]').length)).toEqual([2, 4]);
		expect(groups[0]!.getAttribute('aria-labelledby')).toBe(element.renderRoot.querySelector('.heading')!.id);
		// A filter keeps the headings of the groups that still have rows.
		type(element, '>sort');
		await listed(element, ['Sort lines']);
		expect(headings(element)).toEqual(['Recently used']);
		openPalettes()[0]!.close();
	});

	it('has no heading when all the rows are in one group', async () => {
		void openCommands();
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(headings(element)).toEqual([]);
		expect(element.renderRoot.querySelectorAll('ul[role="group"]')).toHaveLength(0);
		openPalettes()[0]!.close();
	});

	it('has the heading "All commands" when another source has a group above it', async () => {
		app.registry.registerMany([
			source('Test.Above', async () => [row('Above', { group: 'Above' })], { prefix: '>' }, 100),
		]);
		void openCommands();
		const element = await palette_();
		await listed(element, ['Above', ...ALL_COMMANDS]);
		expect(headings(element)).toEqual(['Above', 'All commands']);
		openPalettes()[0]!.close();
	});

	it('shows the heading of a group of any source, and shares it between the rows next to each other', async () => {
		app.registry.registerMany([
			source(
				'Test.Groups',
				async () => [
					row('A', { group: 'First' }),
					row('B', { group: 'First' }),
					row('C', { group: '#gw_palette_empty', translate: true }),
					row('D'),
					row('E', { group: 'First' }),
				],
				{ prefix: '?' },
			),
		]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['A', 'B', 'C', 'D', 'E']);
		expect(headings(element)).toEqual(['First', 'No matches.', 'First']);
		openPalettes()[0]!.close();
	});

	it('shows no heading for a mode that has only one group', async () => {
		app.registry.registerMany([
			source('Test.One', async () => [row('A', { group: 'Only' }), row('B', { group: 'Only' })], { prefix: '?' }),
		]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['A', 'B']);
		expect(headings(element)).toEqual([]);
		openPalettes()[0]!.close();
	});

	it('remembers the command that is chosen, and not one that did not run', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		items(element)[1]!.click();
		await done;
		expect(ran).toEqual(['Sort lines']);
		expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['Test.Command.Sortlines']);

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
		expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['Test.Command.Sortlines']);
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
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		type(element, '>uuid');
		await listed(element, ['Insert UUID']);
		press(element, 'Enter');
		expect(await done).toBe(true);
		expect(openPalettes()).toHaveLength(0);
		expect(ran).toEqual(['Insert UUID']);
		expect(focus).toHaveBeenCalled();
	});

	it('runs the row that is clicked', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		items(element)[1]!.click();
		await done;
		expect(ran).toEqual(['Sort lines']);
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
		expect(selected(element)).toEqual(['Sort lines']);
		type(element, '>');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Insert UUID']);
	});

	it('ignores the other keys, and the keys of an input method', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(press(element, 'a')).toBe(true);
		press(element, 'Enter', { isComposing: true });
		press(element, 'ArrowDown', { isComposing: true });
		await element.updateComplete;
		expect(selected(element)).toEqual(['Insert UUID']);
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
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		openPalettes()[0]!.close();
		expect(await done).toBe(true);
		expect(ran).toEqual([]);
		expect(focus).toHaveBeenCalled();
	});

	it('shows a command that cannot run now as dimmed, skips it, and does not run it', async () => {
		// A second command that needs no editor, so that there is a row to go to.
		app.registry.register({
			type: 'command',
			alias: 'Test.Command.Ping',
			name: 'Ping tool',
			meta: { label: 'Ping tool' },
			api: async () => ({ default: { execute() {} } }),
		});
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, [...ALL_COMMANDS, 'Ping tool']);
		const disabled = () =>
			items(element)
				.filter((li) => li.ariaDisabled === 'true')
				.map(labelOf);
		expect(disabled()).toEqual([]);

		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(disabled()).toEqual(NEED_AN_EDITOR));

		// The first row that can be chosen is active, and the arrow keys go round the rows that can be chosen.
		type(element, '>o');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Open file']);
		items(element)
			.find((li) => labelOf(li) === 'Sort lines')!
			.click();
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Ping tool']);
		press(element, 'ArrowDown');
		await element.updateComplete;
		expect(selected(element)).toEqual(['Open file']);
		expect(openPalettes()).toHaveLength(1);
		expect(ran).toEqual([]);

		app.textInput.current.set(editor);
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
		app.textInput.current.set(undefined);
		type(element, '>open fi');
		await listed(element, ['Open file']);
		press(element, 'Enter');
		// The row runs after the first palette closed: it opens the palette without a prefix.
		await vi.waitFor(() => expect(openPalettes()).toHaveLength(1));
		expect(input(await palette_()).value).toBe('');
		openPalettes()[0]!.close();
		await done;
	});
});

describe('conditions', () => {
	const gate = new State(true);
	beforeEach(() => {
		gate.set(true);
		app.registry.registerMany([
			{ type: 'condition', alias: 'Test.Gate', name: 'Gate', api: async () => ({ default: () => gate }) },
			Object.assign(command('Gated command'), { conditions: [{ alias: 'Test.Gate' }] }),
			Object.assign(
				source('Test.Gated', async () => [row('Gated row')], { prefix: '?' }),
				{
					conditions: [{ alias: 'Test.Gate' }],
				},
			),
		]);
	});

	it('list a command whose conditions are true, and leave out one whose are false', async () => {
		void openCommands();
		const element = await palette_();
		await listed(element, [...ALL_COMMANDS, 'Gated command']);
		openPalettes()[0]!.close();
		await settle();

		gate.set(false);
		void openCommands();
		const again = await palette_();
		await listed(again, ALL_COMMANDS);
		openPalettes()[0]!.close();
	});

	it('give the rows of a source whose conditions are true, and none when they are false', async () => {
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['Gated row']);
		openPalettes()[0]!.close();
		await settle();

		gate.set(false);
		void run(OPEN_FILE);
		const again = await palette_();
		type(again, '?');
		await vi.waitFor(() => expect(again.renderRoot.querySelector('[role="status"]')?.textContent).toBe('No matches.'));
		openPalettes()[0]!.close();
	});
});

describe('the sources without a prefix', () => {
	it('says so when a source cannot be listed, and lists the others', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		app.registry.registerMany([
			source('Test.Broken', async () => Promise.reject(new Error('Nope')), {}, 5),
			source('Test.Fine', async () => [row('Fine')], {}, -5),
		]);
		void run(OPEN_FILE);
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

describe('the focus', () => {
	it('goes to the host when the element that had it is gone', async () => {
		app.textInput.current.set(undefined);
		const input = document.createElement('input');
		appHost(app).append(input);
		input.focus();
		const done = app.commands.execute(OPEN_FILE, input);
		await palette_();
		input.remove();
		openPalettes()[0]!.close();
		await done;
		expect(app.shadowRoot!.activeElement).toBeNull();
	});

	it('goes back to where the command came from when there is no editor', async () => {
		app.textInput.current.set(undefined);
		const input = document.createElement('input');
		appHost(app).append(input);
		input.focus();
		const done = app.commands.execute(OPEN_FILE, input);
		await palette_();
		openPalettes()[0]!.close();
		await done;
		expect(app.shadowRoot!.activeElement).toBe(input);
	});

	it('does not make the list a tab stop', async () => {
		run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(element.renderRoot.querySelector('#list')!.getAttribute('tabindex')).toBe('-1');
	});
});

describe('the modes', () => {
	it('closes when the same key is used again, and switches when it is the other one', async () => {
		const done = run(COMMANDS);
		const element = await palette_();
		await listed(element, ALL_COMMANDS);
		expect(element.mode).toBe('>');

		await run(OPEN_FILE);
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

	it('closes from the mode without a prefix too', async () => {
		const done = run(OPEN_FILE);
		await palette_();
		await run(OPEN_FILE);
		expect(openPalettes()).toHaveLength(0);
		await done;
	});

	it('switches when the prefix is typed or deleted', async () => {
		void run(OPEN_FILE);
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
		void run(OPEN_FILE);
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
			source('Test.Early', async () => [row('B'), row('A')], { prefix: '%' }, 9),
		]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '%');
		await listed(element, ['B', 'A', 'Late']);
		openPalettes()[0]!.close();
	});

	it('shows that the rows are loading, and then the rows', async () => {
		const rows = deferred<GwPaletteRow[]>();
		app.registry.registerMany([source('Test.Slow', () => rows.promise, { prefix: '?' })]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await vi.waitFor(() => expect(element.renderRoot.querySelector('[role="status"]')?.textContent).toBe('Loading…'));
		// There is nothing to choose yet.
		press(element, 'ArrowDown');
		press(element, 'Enter');
		expect(openPalettes()).toHaveLength(1);
		rows.resolve([row('Slow')]);
		await listed(element, ['Slow']);
		expect(element.renderRoot.querySelector('[role="status"]')?.textContent).toBe('1 result');
		openPalettes()[0]!.close();
	});

	it('says how many rows there are, for screen readers only', async () => {
		app.registry.registerMany([source('Test.Counted', async () => [row('One'), row('Two')], { prefix: '?' })]);
		void run(OPEN_FILE);
		const element = await palette_();
		const status = () => element.renderRoot.querySelector('[role="status"]')!;
		type(element, '?');
		await vi.waitFor(() => expect(status().textContent).toBe('2 results'));
		expect(status().classList.contains('count')).toBe(true);
		expect(getComputedStyle(status()).position).toBe('absolute');
		type(element, '?two');
		await vi.waitFor(() => expect(status().textContent).toBe('1 result'));
		// The message that there is nothing is for everyone.
		type(element, '?nothing like this');
		await vi.waitFor(() => expect(status().textContent).toBe('No matches.'));
		expect(status().classList.contains('count')).toBe(false);
		openPalettes()[0]!.close();
	});

	it('moves a page at a time with PageDown and PageUp, and stops at the ends', async () => {
		const many = Array.from({ length: 60 }, (_, index) => `Row ${index + 1}`);
		app.registry.registerMany([source('Test.Many', async () => many.map((label) => row(label)), { prefix: '?' })]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await listed(element, many);
		const list = element.renderRoot.querySelector<HTMLElement>('#list')!;
		const page = Math.floor(list.clientHeight / items(element)[0]!.offsetHeight);
		expect(page).toBeGreaterThan(1);
		const step = async (key: string) => {
			press(element, key);
			await element.updateComplete;
		};
		expect(selected(element)).toEqual(['Row 1']);
		await step('PageUp');
		expect(selected(element)).toEqual(['Row 1']);
		await step('PageDown');
		expect(selected(element)).toEqual([`Row ${1 + page}`]);
		for (let count = 0; count < 60; count++) await step('PageDown');
		expect(selected(element)).toEqual(['Row 60']);
		await step('PageUp');
		expect(selected(element)).toEqual([`Row ${60 - page}`]);
		for (let count = 0; count < 60; count++) await step('PageUp');
		expect(selected(element)).toEqual(['Row 1']);
		// Home and End are left to the text field.
		const home = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true });
		input(element).dispatchEvent(home);
		expect(home.defaultPrevented).toBe(false);
		openPalettes()[0]!.close();
	});

	it('translates the label of a row that asks for it, and shows the label of another as it is', async () => {
		app.registry.registerMany([
			source('Test.Terms', async () => [row('#gw_palette_empty', { translate: true }), row('#gw_palette_empty')], {
				prefix: '?',
			}),
		]);
		void run(OPEN_FILE);
		const element = await palette_();
		type(element, '?');
		await listed(element, ['No matches.', '#gw_palette_empty']);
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
		void run(OPEN_FILE);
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
		const done = run(OPEN_FILE);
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
		void run(OPEN_FILE);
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
		appHost(app).append(element);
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
});

describe('the icon', () => {
	it('is a stroked Lucide icon', async () => {
		const { default: icons } = await import('./icons.ts');
		expect(icons['command-palette']).toContain('fill="none"');
	});
});
