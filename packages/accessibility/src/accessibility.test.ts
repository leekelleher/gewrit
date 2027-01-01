import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { appHost, deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';
import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { extensions as textarea } from '@gewrit/text/extension';
import { extensions } from './extension.ts';
import icons from './icons.ts';
import { version } from '../../../package.json';

const CHECK = 'Gw.Command.Accessibility.Check';

const dialogs = (app: GwAppElement) =>
	app.renderRoot.querySelector('gw-modal-host')!.renderRoot.querySelectorAll('dialog');

const modal = (app: GwAppElement) => deepQuery(app.renderRoot, 'gw-accessibility-modal')!.shadowRoot!;

/** Mount an app with an editor that holds `text`, and run the check. */
async function check(text: string, caret = 0) {
	const app = await mountApp(...textarea, ...extensions);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	const editor: GwTextInputApi = app.textInput.current.get()!;
	editor.setText(text);
	editor.setSelection(caret, caret);
	const done = app.commands.execute(CHECK, appHost(app));
	await vi.waitFor(() => expect(modal(app).querySelector('#summary')).toBeTruthy());
	return { app, editor, done };
}

afterEach(unmountApps);

describe('the accessibility check', () => {
	it('lists each problem with its line and how to repair it', async () => {
		const { app } = await check('### a\n![](/x.png)\n[here](/b) [](/c)');
		expect(modal(app).querySelector('#summary')!.textContent).toBe('4 problems found');
		const rows = [...modal(app).querySelectorAll('li button')].map((button) =>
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
		expect(modal(app).querySelector('#summary')!.textContent).toBe('1 problem found');
	});

	it('closes on a problem, and selects its text', async () => {
		const { app, editor, done } = await check('a ![](/x.png) b');
		const first = modal(app).querySelector<HTMLButtonElement>('li button')!;
		await vi.waitFor(() => expect(first.matches(':focus')).toBe(true));
		first.click();
		await done;
		expect(dialogs(app)).toHaveLength(0);
		expect(editor.getSelection()).toEqual({ start: 2, end: 13 });
		expect(deepQuery(app.renderRoot, 'textarea')!.matches(':focus')).toBe(true);
	});

	it('gives the focus back to the text, and keeps the selection, when it is dismissed', async () => {
		const { app, editor, done } = await check('![](/x.png)', 3);
		await userEvent.keyboard('{Escape}');
		await done;
		expect(editor.getSelection()).toEqual({ start: 3, end: 3 });
		expect(deepQuery(app.renderRoot, 'textarea')!.matches(':focus')).toBe(true);
	});

	it('says that these checks found nothing, and has the focus on that', async () => {
		const { app } = await check('## Fine');
		expect(modal(app).querySelector('#summary')!.textContent).toBe('No problems were found by these checks');
		expect(modal(app).querySelectorAll('li')).toHaveLength(0);
		await vi.waitFor(() => expect(modal(app).querySelector('#summary')!.matches(':focus')).toBe(true));
	});

	it('links to the writing guide of this version, in a new tab', async () => {
		const { app } = await check('');
		const guide = modal(app).querySelector('a')!;
		expect(guide.href).toBe(`https://github.com/leekelleher/gewrit/blob/${version}/docs/accessible-writing.md`);
		expect([guide.target, guide.rel]).toEqual(['_blank', 'noopener']);
	});

	it('opens once', async () => {
		const { app } = await check('');
		expect(await app.commands.execute(CHECK, appHost(app))).toBe(true);
		expect(dialogs(app)).toHaveLength(1);
	});

	it('is not listed without a text input', async () => {
		const app = await mountApp(...extensions);
		expect(await app.commands.execute(CHECK, appHost(app))).toBe(false);
		expect(dialogs(app)).toHaveLength(0);
	});

	it('shows no problems when it got no data', async () => {
		const element = document.body.appendChild(document.createElement('gw-accessibility-modal'));
		await element.updateComplete;
		expect(element.shadowRoot!.querySelectorAll('li')).toHaveLength(0);
		element.remove();
	});

	it('has the icon of its command', () => {
		expect(icons.accessibility).toContain('<svg');
	});
});
