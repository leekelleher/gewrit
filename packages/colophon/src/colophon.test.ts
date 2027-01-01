import { afterEach, describe, expect, it, vi } from 'vitest';
import { appHost, deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';
import type { GwAppElement } from '@gewrit/core';
import { extensions } from './extension.ts';
import icons from './icons.ts';
import { version } from '../../../package.json';

const SHOW = 'Gw.Command.Colophon.Show';

const manifest = (alias: string, name: string, type = 'thing') => ({ type, alias, name });

const dialogs = (app: GwAppElement) =>
	app.renderRoot.querySelector('gw-modal-host')!.renderRoot.querySelectorAll('dialog');

const modal = (app: GwAppElement) => deepQuery(app.renderRoot, 'gw-colophon-modal')!.shadowRoot!;

/** The headings of the dialog, each with its rows: name, type and alias. */
const sections = (app: GwAppElement) =>
	[...modal(app).querySelectorAll('details')].map((details) => ({
		heading: details.querySelector('summary')!.textContent,
		rows: [...details.querySelectorAll('li')].map((row) => [...row.children].map((part) => part.textContent)),
	}));

const section = (app: GwAppElement, name: string) =>
	sections(app).find((candidate) => candidate.heading!.startsWith(`${name} (`));

/** Mount an app with this package under its name, and `more` packages, and open the dialog from a button. */
async function open(...more: [string, ...ReturnType<typeof manifest>[]][]) {
	const app = await mountApp();
	for (const extension of extensions) app.registry.register(extension, 'Colophon');
	for (const [packageName, ...manifests] of more) {
		for (const item of manifests) app.registry.register(item, packageName);
	}
	const button = appHost(app).appendChild(document.createElement('button'));
	button.focus();
	const done = app.commands.execute(SHOW, button);
	await vi.waitFor(() => expect(section(app, 'Colophon')).toBeDefined());
	return { app, button, done };
}

afterEach(unmountApps);

describe('the About Gewrit dialog', () => {
	it('lists each extension with its name, type and alias, under its package', async () => {
		const { app } = await open(['Letters', manifest('Test.B', 'Bee'), manifest('Test.A', 'Ay', 'other')]);
		expect(section(app, 'Letters')).toEqual({
			heading: 'Letters (2)',
			rows: [
				['Bee', 'thing', 'Test.B'],
				['Ay', 'other', 'Test.A'],
			],
		});
	});

	it('puts the packages in the order of registration, and the core last', async () => {
		const { app } = await open(['Second', manifest('Test.2', 'Two')], ['First', manifest('Test.1', 'One')]);
		expect(sections(app).map(({ heading }) => heading!.replace(/ \(\d+\)$/, ''))).toEqual([
			'Colophon',
			'Second',
			'First',
			'Core',
		]);
		expect(section(app, 'Core')!.rows).toContainEqual(['Command palette', 'command', 'Gw.Command.Palette.Commands']);
	});

	it('follows the registry while it is open', async () => {
		const { app } = await open();
		app.registry.register(manifest('Test.Late', 'Late'), 'Letters');
		await vi.waitFor(() => expect(section(app, 'Letters')?.heading).toBe('Letters (1)'));
		app.registry.unregister('Test.Late');
		await vi.waitFor(() => expect(section(app, 'Letters')).toBeUndefined());
	});

	it('says what Gewrit is, and its version', async () => {
		const { app } = await open();
		expect(modal(app).querySelector('#title')!.textContent).toBe('About Gewrit');
		expect(modal(app).querySelector('#version')!.textContent).toBe(version);
		expect(modal(app).querySelector('#tagline')!.textContent).toBe(
			'A minimalist, local-first place to write. Everything else is an extension.',
		);
	});

	it('links to the repository, and to the files of this version, in a new tab', async () => {
		const { app } = await open();
		const links = [...modal(app).querySelectorAll('a')];
		const repository = 'https://github.com/leekelleher/gewrit';
		expect(links.map((link) => [link.textContent, link.href])).toEqual([
			['GitHub', repository],
			['Changelog', `${repository}/blob/${version}/CHANGELOG.md`],
			['MIT licence', `${repository}/blob/${version}/LICENSE`],
			['Third-party notices', `${repository}/blob/${version}/apps/editor/src/public/THIRD-PARTY-NOTICES.md`],
		]);
		expect(links.map((link) => [link.target, link.rel])).toEqual(Array(4).fill(['_blank', 'noopener']));
	});

	it('counts the extensions, all and by package', async () => {
		const { app } = await open(['Letters', manifest('Test.A', 'Ay'), manifest('Test.B', 'Bee')]);
		const total = sections(app).reduce((sum, { rows }) => sum + rows.length, 0);
		expect(modal(app).querySelector('h2')!.textContent).toBe(`Enabled extensions (${total})`);
		expect(section(app, 'Letters')!.heading).toBe('Letters (2)');
	});

	it('has every package closed, and the focus on the first', async () => {
		const { app } = await open();
		const all = [...modal(app).querySelectorAll('details')];
		expect(all.filter((details) => details.open)).toEqual([]);
		await vi.waitFor(() => expect(all[0]!.querySelector('summary')!.matches(':focus')).toBe(true));
	});

	it('opens one package at a time, and puts it at the top of the list', async () => {
		const { app } = await open(['Letters', manifest('Test.A', 'Ay')]);
		const [first, second] = [...modal(app).querySelectorAll('details')];
		const scrolled = vi.spyOn(second!, 'scrollIntoView');
		first!.querySelector('summary')!.click();
		await vi.waitFor(() => expect(first!.open).toBe(true));
		second!.querySelector('summary')!.click();
		await vi.waitFor(() => expect([first!.open, second!.open]).toEqual([false, true]));
		await vi.waitFor(() => expect(scrolled).toHaveBeenCalledWith({ block: 'start' }));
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

	it('shows no rows outside an app', async () => {
		const element = document.body.appendChild(document.createElement('gw-colophon-modal'));
		await element.updateComplete;
		expect(element.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		element.remove();
	});

	it('has the icon of its command', () => {
		expect(icons.info).toContain('<svg');
	});
});
