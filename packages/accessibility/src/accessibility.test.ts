import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { appHost, deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';
import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { extensions as textarea_ } from '@gewrit/text/extension';
import { extensions } from './extension.ts';
import icons from './icons.ts';
import { version } from '../../../package.json';

const CHECK = 'Gw.Command.Accessibility.Check';

const panel = (app: GwAppElement) => deepQuery(app.renderRoot, 'gw-accessibility-panel');

const inPanel = <T extends Element = HTMLElement>(app: GwAppElement, selector: string) =>
	panel(app)!.shadowRoot!.querySelector<T>(selector)!;

const summary = (app: GwAppElement) => inPanel(app, '#summary').textContent;

const textarea = (app: GwAppElement) => deepQuery<HTMLTextAreaElement>(app.renderRoot, 'textarea')!;

/** Mount an app with an editor that holds `text`, and open the check. */
async function check(text: string) {
	const app = await mountApp(...textarea_, ...extensions);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	const editor: GwTextInputApi = app.textInput.current.get()!;
	editor.setText(text);
	await app.commands.execute(CHECK, appHost(app));
	await vi.waitFor(() => expect(panel(app)?.shadowRoot!.querySelector('#summary')).toBeTruthy());
	// The terms arrive after the panel.
	await vi.waitFor(() => expect(summary(app)).not.toContain('accessibility_'));
	return { app, editor };
}

afterEach(async () => {
	unmountApps();
	await page.viewport(1280, 720);
});

describe('the accessibility check', () => {
	it('lists each problem with its line and how to repair it', async () => {
		const { app } = await check('### a\n![](/x.png)\n[here](/b) [](/c)');
		expect(summary(app)).toBe('4 problems found');
		const rows = [...panel(app)!.shadowRoot!.querySelectorAll('li button')].map((button) =>
			[...button.children].map((part) => part.textContent),
		);
		expect(rows).toEqual([
			['Line 1: A heading level is skipped', 'Use one level below the heading before it. The page title is level 1.'],
			[
				'Line 2: An image has no alt text',
				'Describe the image between the brackets. Leave them empty only for decoration.',
			],
			['Line 3: The link text is vague', 'Say where the link goes, in words that make sense on their own.'],
			['Line 3: A link has no text', 'Write where the link goes between the brackets.'],
		]);
	});

	it('counts one problem as one', async () => {
		const { app } = await check('![](/x.png)');
		expect(summary(app)).toBe('1 problem found');
	});

	it('selects the problem that is chosen, and stays open', async () => {
		const { app, editor } = await check('a ![](/x.png) b');
		const first = inPanel<HTMLButtonElement>(app, 'li button');
		await vi.waitFor(() => expect(first.matches(':focus')).toBe(true));
		first.click();
		expect(editor.getSelection()).toEqual({ start: 2, end: 13 });
		expect(textarea(app).matches(':focus')).toBe(true);
		expect(panel(app)).toBeTruthy();
	});

	it('closes where it covers the text', async () => {
		await page.viewport(400, 700);
		const { app, editor } = await check('![](/x.png)');
		inPanel<HTMLButtonElement>(app, 'li button').click();
		await vi.waitFor(() => expect(panel(app)).toBeNull());
		expect(editor.getSelection()).toEqual({ start: 0, end: 11 });
		expect(textarea(app).matches(':focus')).toBe(true);
	});

	it('follows the text while it is written', async () => {
		const { app } = await check('![](/x.png)');
		await userEvent.fill(textarea(app), '![cow](/x.png)');
		await vi.waitFor(() => expect(summary(app)).toBe('No problems were found by these checks'));
		await userEvent.fill(textarea(app), '### a');
		await vi.waitFor(() => expect(summary(app)).toBe('1 problem found'));
	});

	it('only brings the list up to date when the text changed under a choice', async () => {
		const { app, editor } = await check('![](/x.png)');
		editor.setText('a ![](/x.png)');
		editor.setSelection(0, 0);
		inPanel<HTMLButtonElement>(app, 'li button').click();
		expect(editor.getSelection()).toEqual({ start: 0, end: 0 });
		await vi.waitFor(() => expect(inPanel(app, 'li span').textContent).toContain('Line 1'));
		inPanel<HTMLButtonElement>(app, 'li button').click();
		expect(editor.getSelection()).toEqual({ start: 2, end: 13 });
	});

	it('says that there is no text while there is no text input, and checks the next one', async () => {
		const { app, editor } = await check('![](/x.png)');
		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(summary(app)).toBe('There is no text to check'));
		expect(panel(app)!.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		app.textInput.current.set(editor);
		await vi.waitFor(() => expect(summary(app)).toBe('1 problem found'));
	});

	it('says that these checks found nothing, and has the focus on that', async () => {
		const { app } = await check('## Fine');
		expect(summary(app)).toBe('No problems were found by these checks');
		expect(panel(app)!.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		await vi.waitFor(() => expect(inPanel(app, '#summary').matches(':focus')).toBe(true));
	});

	it('links to the writing guide of this version, in a new tab', async () => {
		const { app } = await check('');
		const guide = inPanel<HTMLAnchorElement>(app, 'a');
		expect(guide.href).toBe(`https://github.com/leekelleher/gewrit/blob/${version}/docs/accessible-writing.md`);
		expect([guide.target, guide.rel]).toEqual(['_blank', 'noopener']);
	});

	it('closes when the command runs again, and gives the focus back', async () => {
		const { app } = await check('![](/x.png)');
		await vi.waitFor(() => expect(inPanel(app, 'li button').matches(':focus')).toBe(true));
		await app.commands.execute(CHECK, appHost(app));
		await vi.waitFor(() => expect(panel(app)).toBeNull());
		expect(textarea(app).matches(':focus')).toBe(true);
	});

	it('is not listed without a text input', async () => {
		const app = await mountApp(...extensions);
		expect(await app.commands.execute(CHECK, appHost(app))).toBe(false);
		expect(panel(app)).toBeNull();
	});

	it('has the icon of its command', () => {
		expect(icons.accessibility).toContain('<svg');
	});
});
