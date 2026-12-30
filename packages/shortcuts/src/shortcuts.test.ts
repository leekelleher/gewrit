import { afterEach, describe, expect, it, vi } from 'vitest';
import { appHost, deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';
import type { GwAnyManifest, GwAppElement, GwCommandManifest } from '@gewrit/core';
import { extensions } from './extension.ts';
import icons from './icons.ts';

const SHOW = 'Gw.Command.Shortcuts.Show';

const command = (alias: string, name: string, label?: string): GwCommandManifest => ({
	type: 'command',
	alias,
	name,
	meta: { label },
	api: async () => ({ default: { execute: () => {} } }),
});

const keybinding = (alias: string, key: string, commandAlias: string): GwAnyManifest => ({
	type: 'keybinding',
	alias,
	name: key,
	meta: { key, command: commandAlias },
});

const dialogs = (app: GwAppElement) =>
	app.renderRoot.querySelector('gw-modal-host')!.renderRoot.querySelectorAll('dialog');

/** The rows of the dialog: the label of each command, and its keys. */
const rows = (app: GwAppElement) =>
	[...deepQuery(app.renderRoot, 'gw-shortcuts-modal')!.shadowRoot!.querySelectorAll('li')].map((row) => ({
		label: row.querySelector('span')!.textContent,
		keys: [...row.querySelectorAll('kbd')].map((key) => key.textContent),
	}));

/** Mount an app with the package and `others`, and open the dialog from a button inside the app. */
async function open(...others: GwAnyManifest[]) {
	const app = await mountApp(...extensions, ...others);
	const button = appHost(app).appendChild(document.createElement('button'));
	button.focus();
	const done = app.commands.execute(SHOW, button);
	await vi.waitFor(() => expect(rows(app).length).toBeGreaterThan(0));
	return { app, button, done };
}

afterEach(unmountApps);

describe('the shortcuts dialog', () => {
	it('lists each command that has a keybinding, with all its keys, in the order of the commands', async () => {
		const { app } = await open(
			{
				type: 'localization',
				alias: 'Test.Localization',
				name: 'Test',
				meta: { culture: 'en' },
				localizations: async () => ({ default: { test_bold: 'Bold text' } }),
			},
			command('Test.Bold', 'Bold', '#test_bold'),
			command('Test.Named', 'Named command'),
			command('Test.Unbound', 'No keys'),
			keybinding('Test.K1', 'Alt+B', 'Test.Bold'),
			keybinding('Test.K2', 'F2 F3', 'Test.Bold'),
			keybinding('Test.K3', 'F4', 'Test.Named'),
			keybinding('Test.K4', 'F5', 'Test.Gone'),
		);
		await vi.waitFor(() => expect(rows(app).map((row) => row.label)).toContain('Bold text'));
		const listed = rows(app);
		expect(listed.filter((row) => ['Bold text', 'Named command'].includes(row.label!))).toEqual([
			{ label: 'Bold text', keys: ['Alt+B', 'F2 F3'] },
			{ label: 'Named command', keys: ['F4'] },
		]);
		expect(listed.map((row) => row.label)).not.toContain('No keys');
		expect(listed.flatMap((row) => row.keys)).not.toContain('F5');
		// Its own command is in the list too.
		expect(listed.find((row) => row.label === 'Keyboard shortcuts')!.keys[0]).toMatch(/^(Ctrl|Cmd)\+K (Ctrl|Cmd)\+S$/);
	});

	it('lists the commands of each group under its label, and the others last', async () => {
		const grouped = (alias: string, name: string) => ({ ...command(alias, name), group: 'Test.Group' });
		const { app } = await open(
			{ type: 'group', alias: 'Test.Group', name: 'Formatting' },
			{ type: 'group', alias: 'Test.Labelled', name: 'By name', meta: { label: 'Inserting' } },
			{ ...command('Test.Insert', 'Insert'), group: 'Test.Labelled' },
			keybinding('Test.K3', 'F6', 'Test.Insert'),
			command('Test.Alone', 'Alone'),
			grouped('Test.Bold', 'Bold'),
			grouped('Test.Unbound', 'No keys'),
			keybinding('Test.K1', 'F2', 'Test.Alone'),
			keybinding('Test.K2', 'F3', 'Test.Bold'),
		);
		const root = deepQuery(app.renderRoot, 'gw-shortcuts-modal')!.shadowRoot!;
		const sections = () =>
			[...root.querySelectorAll('ul')].map((list) => [
				root.getElementById(list.getAttribute('aria-labelledby') ?? '')?.textContent,
				[...list.querySelectorAll('li span:first-child')].map((label) => label.textContent),
			]);
		await vi.waitFor(() =>
			expect(sections()).toEqual([
				['Inserting', ['Insert']],
				['Formatting', ['Bold']],
				['Other commands', ['Command palette', 'Keyboard shortcuts', 'Alone']],
			]),
		);
	});

	it('has no heading without a group', async () => {
		const { app } = await open();
		expect(deepQuery(app.renderRoot, 'gw-shortcuts-modal')!.shadowRoot!.querySelector('h3')).toBeNull();
	});

	it('gives the list the focus, so the keys scroll it', async () => {
		const { app } = await open();
		const list = deepQuery(app.renderRoot, 'gw-shortcuts-modal')!.shadowRoot!.querySelector<HTMLElement>('#list')!;
		await vi.waitFor(() => expect(list.matches(':focus')).toBe(true));
	});

	it('opens once, and puts the focus back when it closes', async () => {
		const { app, button, done } = await open();
		expect(await app.commands.execute(SHOW, button)).toBe(true);
		expect(dialogs(app)).toHaveLength(1);
		dialogs(app)[0]!.close();
		await done;
		expect(dialogs(app)).toHaveLength(0);
		expect((app.renderRoot as ShadowRoot).activeElement).toBe(button);
	});

	it('lists a command without a meta by its name', async () => {
		const bare: GwAnyManifest = {
			type: 'command',
			alias: 'Test.Bare',
			name: 'Bare command',
			api: async () => ({ default: { execute: () => {} } }),
		};
		const { app } = await open(bare, keybinding('Test.K', 'F4', 'Test.Bare'));
		expect(rows(app)).toContainEqual({ label: 'Bare command', keys: ['F4'] });
	});

	it('shows no rows outside an app', async () => {
		const element = document.body.appendChild(document.createElement('gw-shortcuts-modal'));
		await element.updateComplete;
		expect(element.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		element.remove();
	});

	it('has the icon of its command', () => {
		expect(icons.keyboard).toContain('<svg');
	});
});
