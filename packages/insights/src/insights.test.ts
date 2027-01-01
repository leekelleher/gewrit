import { afterEach, describe, expect, it, vi } from 'vitest';
import { appHost, deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';
import type { GwAppElement } from '@gewrit/core';
import { extensions } from './extension.ts';
import icons from './icons.ts';

const SHOW = 'Gw.Command.Insights.Show';

const manifest = (alias: string, name: string, type = 'thing') => ({ type, alias, name });

const dialogs = (app: GwAppElement) =>
	app.renderRoot.querySelector('gw-modal-host')!.renderRoot.querySelectorAll('dialog');

const modal = (app: GwAppElement) => deepQuery(app.renderRoot, 'gw-insights-modal')!.shadowRoot!;

/** The headings of the dialog, each with its rows: name, type and alias. */
const sections = (app: GwAppElement) =>
	[...modal(app).querySelectorAll('ul')].map((list) => ({
		heading: modal(app).getElementById(list.getAttribute('aria-labelledby')!)!.textContent,
		rows: [...list.querySelectorAll('li')].map((row) => [...row.children].map((part) => part.textContent)),
	}));

const section = (app: GwAppElement, name: string) =>
	sections(app).find((candidate) => candidate.heading!.startsWith(`${name} (`));

/** Mount an app with this package under its name, and `more` packages, and open the dialog from a button. */
async function open(...more: [string, ...ReturnType<typeof manifest>[]][]) {
	const app = await mountApp();
	for (const extension of extensions) app.registry.register(extension, 'Insights');
	for (const [packageName, ...manifests] of more) {
		for (const item of manifests) app.registry.register(item, packageName);
	}
	const button = appHost(app).appendChild(document.createElement('button'));
	button.focus();
	const done = app.commands.execute(SHOW, button);
	await vi.waitFor(() => expect(section(app, 'Insights')).toBeDefined());
	return { app, button, done };
}

afterEach(unmountApps);

describe('the enabled extensions dialog', () => {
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
			'Insights',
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

	it('has its title, and gives the list the focus, so the keys scroll it', async () => {
		const { app } = await open();
		expect(modal(app).querySelector('#title')!.textContent).toBe('Enabled extensions');
		await vi.waitFor(() => expect(modal(app).querySelector('#list')!.matches(':focus')).toBe(true));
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
		const element = document.body.appendChild(document.createElement('gw-insights-modal'));
		await element.updateComplete;
		expect(element.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		element.remove();
	});

	it('has the icon of its command', () => {
		expect(icons.puzzle).toContain('<svg');
	});
});
