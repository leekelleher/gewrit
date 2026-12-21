import { GW_EDITOR_CONTEXT, State } from '@gewrit/core';
import type { GwAppElement, GwMenuItemManifest } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as utilities } from '../utilities/index.ts';
import { extensions as menu } from './index.ts';
import { GwMenuEntryElement } from './menu-entry.element.ts';
import { GwMenuPanelElement } from './menu-panel.element.ts';

/** The entries that the utilities package adds to the menu. */
const UTILITIES = 8;

/** A command with no label and no icon. */
const BARE = 'Test.Command.Bare';

let app: GwAppElement;

beforeEach(async () => {
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...utilities, ...menu);
	app.registry.register({
		type: 'command',
		alias: BARE,
		name: 'Bare',
		api: async () => ({ default: { execute() {} } }),
	});
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem('gewrit:settings');
});

const toggle = () => app.commands.execute('Gw.Command.Menu.Toggle', app.editor.current.get()!.element);
const entries = (panel: GwMenuPanelElement) => [...panel.renderRoot.querySelectorAll('gw-menu-entry')];
const button = (entry: Element) => (entry as GwMenuEntryElement).renderRoot.querySelector('button')!;
const text = (entry: Element) => button(entry).textContent!.replace(/\s+/g, ' ').trim();

async function openMenu(count = UTILITIES): Promise<GwMenuPanelElement> {
	await toggle();
	const panel = app.panels.current.get()!.element as GwMenuPanelElement;
	await vi.waitFor(() => expect(entries(panel)).toHaveLength(count));
	return panel;
}

const item = (alias: string, meta: Partial<GwMenuItemManifest['meta']>, rest = {}): GwMenuItemManifest => ({
	type: 'menuItem',
	alias,
	name: alias,
	meta: { command: BARE, ...meta },
	...rest,
});

describe('the menu panel', () => {
	it('opens and closes with its command', async () => {
		await toggle();
		expect(app.panels.current.get()?.element.localName).toBe('gw-menu-panel');
		await toggle();
		expect(app.panels.current.get()).toBeUndefined();
	});

	it('closes with its close button', async () => {
		const panel = await openMenu();
		panel.renderRoot.querySelector<HTMLButtonElement>('.close')!.click();
		expect(app.panels.current.get()).toBeUndefined();
	});

	it('does nothing when its close button is pressed outside the panel API', async () => {
		const panel = new GwMenuPanelElement();
		app.renderRoot.querySelector('main')!.append(panel);
		await panel.updateComplete;
		expect(() => panel.renderRoot.querySelector<HTMLButtonElement>('.close')!.click()).not.toThrow();
	});

	it('shows no entries outside an app', async () => {
		const panel = new GwMenuPanelElement();
		document.body.append(panel);
		await panel.updateComplete;
		expect(entries(panel)).toHaveLength(0);
		panel.remove();
	});

	it('lists the menu items with their labels and their shortcuts', async () => {
		const panel = await openMenu();
		await vi.waitFor(() =>
			expect(entries(panel).map(text)).toEqual([
				expect.stringMatching(/^Insert date and time (Ctrl|Cmd)\+K D$/),
				expect.stringMatching(/^Insert UUID (Ctrl|Cmd)\+K U$/),
				'Insert password',
				'Insert passphrase',
				'Encode to Base64',
				'Decode from Base64',
				'Sort lines',
				'Shuffle lines',
			]),
		);
		expect(entries(panel).map((entry) => entry.renderRoot.querySelector('gw-icon')?.getAttribute('name'))).toEqual([
			'clock',
			'hash',
			'key',
			'words',
			'lock',
			'unlock',
			'sort',
			'shuffle',
		]);
		expect(panel.renderRoot.querySelector('h2')?.textContent).toBe('Menu');
	});

	it('shows an item from any package, with its name when it has no label and no shortcut', async () => {
		app.registry.register(item('Test.Plain', {}, { name: 'Plain' }));
		const panel = await openMenu(UTILITIES + 1);
		expect(entries(panel).map(text)).toContain('Plain');
		expect(entries(panel).at(-1)!.renderRoot.querySelector('gw-icon')).toBeNull();
	});

	it('takes the label and the icon of the command, and prefers its own', async () => {
		app.registry.registerMany([
			item('Test.Command', { command: 'Gw.Command.Utilities.SortLines' }, { name: 'Ignored' }),
			item('Test.Own', { command: 'Gw.Command.Utilities.SortLines', label: 'Own label', icon: 'own' }),
		]);
		const panel = await openMenu(UTILITIES + 2);
		const [command, own] = entries(panel).slice(-2);
		// The terms load after the first render.
		await vi.waitFor(() => expect(text(command!)).toBe('Sort lines'));
		expect(command!.renderRoot.querySelector('gw-icon')?.getAttribute('name')).toBe('sort');
		expect(text(own!)).toBe('Own label');
		expect(own!.renderRoot.querySelector('gw-icon')?.getAttribute('name')).toBe('own');
	});

	it('leaves out an item whose conditions are false, until they are true', async () => {
		const flag = new State(false);
		app.registry.registerMany([
			{
				type: 'condition',
				alias: 'Test.Flag',
				name: 'Flag',
				// A condition reads contexts through the host of the panel.
				api: async () => ({
					default: ({ consume }) => {
						consume(GW_EDITOR_CONTEXT);
						return flag;
					},
				}),
			},
			item('Test.Hidden', {}, { name: 'Hidden', conditions: [{ alias: 'Test.Flag' }] }),
		]);
		const panel = await openMenu();
		expect(entries(panel)).toHaveLength(UTILITIES);
		flag.set(true);
		await vi.waitFor(() => expect(entries(panel)).toHaveLength(UTILITIES + 1));
		expect(entries(panel).map(text)).toContainEqual(expect.stringMatching(/^Hidden/));
	});

	it('runs the command of an entry, keeps the menu open and returns the focus to the editor', async () => {
		const panel = await openMenu();
		const editor = app.editor.current.get()!;
		const focus = vi.spyOn(editor, 'focus');
		editor.setText('');
		button(entries(panel)[1]!).click();
		await vi.waitFor(() => expect(focus).toHaveBeenCalled());
		expect(editor.getText()).toMatch(/^[0-9a-f]{8}-/);
		expect(app.panels.current.get()?.element).toBe(panel);
	});

	it('disables the entries while their command is not enabled', async () => {
		const panel = await openMenu();
		await vi.waitFor(() => expect(button(entries(panel)[0]!).disabled).toBe(false));
		app.editor.current.set(undefined);
		await vi.waitFor(() => expect(entries(panel).every((entry) => button(entry).disabled)).toBe(true));
	});
});

describe('an entry', () => {
	async function mountEntry(manifest?: GwMenuItemManifest): Promise<GwMenuEntryElement> {
		const entry = new GwMenuEntryElement();
		entry.manifest = manifest;
		app.renderRoot.querySelector('main')!.append(entry);
		await entry.updateComplete;
		return entry;
	}

	it('is disabled without a manifest, without its meta, or without a command', async () => {
		expect(button(await mountEntry()).disabled).toBe(true);
		const bare = { type: 'menuItem', alias: 'Bare', name: 'Bare' } as GwMenuItemManifest;
		expect(button(await mountEntry(bare)).disabled).toBe(true);
		const none = item('None', { command: undefined });
		expect(button(await mountEntry(none)).disabled).toBe(true);
	});

	it('does nothing when it is clicked without a command', async () => {
		const entry = await mountEntry(item('None', { command: undefined }));
		const inner = button(entry);
		inner.removeAttribute('disabled');
		expect(() => inner.click()).not.toThrow();
	});

	it('follows a new manifest', async () => {
		const entry = await mountEntry(item('First', { command: undefined }));
		expect(button(entry).disabled).toBe(true);
		entry.manifest = item('Second', { command: BARE });
		await vi.waitFor(() => expect(button(entry).disabled).toBe(false));
		expect(text(entry)).toMatch(/^Second/);
	});
});
