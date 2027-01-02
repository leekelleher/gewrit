import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { appHost, deepQuery, mountApp, settle, unmountApps } from '@gewrit/test-utils';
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
	await vi.waitFor(() => expect(summary(app)).not.toMatch(/accessibility_|Checking/));
	return { app, editor };
}

afterEach(async () => {
	unmountApps();
	await page.viewport(1280, 720);
});

/** Register one more check, that answers with what `answer` returns. */
function register(app: GwAppElement, alias: string, answer: (source: { text: string; prose: string }) => unknown) {
	app.registry.register({
		type: 'accessibilityCheck',
		alias,
		name: alias,
		api: async () => ({ default: answer }),
	} as never);
}

const cowSaying = (message: string) => () => [{ from: 0, to: 1, message, repair: 'Move it.' }];
const cow = cowSaying('A cow');

const rows = (app: GwAppElement) =>
	[...panel(app)!.shadowRoot!.querySelectorAll('li button span:first-child')].map((row) => row.textContent);

describe('checks of other packages', () => {
	it('shows what a registered check finds, among the others, and drops it with the check', async () => {
		const { app } = await check('a\n![](/x.png)');
		register(app, 'Test.Cow', cow);
		await vi.waitFor(() => expect(rows(app)).toEqual(['Line 1: A cow', 'Line 2: An image has no alt text']));
		app.registry.unregister('Test.Cow');
		await vi.waitFor(() => expect(rows(app)).toEqual(['Line 2: An image has no alt text']));
	});

	it('gets the raw text and the prose', async () => {
		const { app, editor } = await check('');
		const answer = vi.fn(() => []);
		register(app, 'Test.Spy', answer);
		editor.setText('`a`');
		await vi.waitFor(() => expect(answer).toHaveBeenLastCalledWith({ text: '`a`', prose: 'xxx' }));
	});

	it('says that it is checking until every check has answered', async () => {
		const { app } = await check('');
		let answer!: (findings: unknown) => void;
		register(app, 'Test.Slow', () => new Promise((resolve) => (answer = resolve)));
		await vi.waitFor(() => expect(answer).toBeTruthy());
		app.textInput.current.set(undefined);
		app.textInput.current.set(app.textInput.current.get());
		await vi.waitFor(() => expect(summary(app)).toBe('There is no text to check'));
	});

	it('does not check again for a text that is back to what it was', async () => {
		const { app, editor } = await check('a');
		const answer = vi.fn(() => []);
		register(app, 'Test.Spy', answer);
		await vi.waitFor(() => expect(answer).toHaveBeenCalledTimes(1));
		editor.setText('b');
		editor.setText('a');
		// Longer than the panel waits after a change.
		await new Promise((resolve) => setTimeout(resolve, 500));
		expect(answer).toHaveBeenCalledTimes(1);
	});

	it('drops an answer that is about an old text', async () => {
		const { app, editor } = await check('old');
		const answers: ((findings: unknown) => void)[] = [];
		register(app, 'Test.Slow', () => new Promise((resolve) => answers.push(resolve)));
		await vi.waitFor(() => expect(answers).toHaveLength(1));
		editor.setText('new');
		await vi.waitFor(() => expect(answers).toHaveLength(2));
		answers[1]!(cowSaying('New')());
		await vi.waitFor(() => expect(rows(app)).toEqual(['Line 1: New']));
		answers[0]!(cowSaying('Old')());
		await settle();
		expect(rows(app)).toEqual(['Line 1: New']);
	});

	it('says Checking before the first answer, then puts the focus on the first problem', async () => {
		const app = await mountApp(...textarea_, ...extensions);
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		app.textInput.current.get()!.setText('a');
		let answer!: (findings: unknown) => void;
		register(app, 'Test.Slow', () => new Promise((resolve) => (answer = resolve)));
		await app.commands.execute(CHECK, appHost(app));
		await vi.waitFor(() => expect(answer).toBeTruthy());
		await vi.waitFor(() => expect(summary(app)).toBe('Checking…'));
		await vi.waitFor(() => expect(inPanel(app, '#summary').matches(':focus')).toBe(true));
		answer(cow());
		await vi.waitFor(() => expect(inPanel(app, 'li button').matches(':focus')).toBe(true));
	});

	it('names a check that fails, and shows what the others find', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { app } = await check('![](/x.png)');
		register(app, 'Test.Broken', () => {
			throw new Error('broken');
		});
		register(app, 'Test.Odd', () => 'not a list');
		await vi.waitFor(() =>
			expect([...panel(app)!.shadowRoot!.querySelectorAll('.failed')].map((p) => p.textContent)).toEqual([
				'The check “Test.Broken” failed',
				'The check “Test.Odd” failed',
			]),
		);
		expect(rows(app)).toHaveLength(1);
		expect(logged).toHaveBeenCalled();
		logged.mockRestore();
	});

	it('gives up on a check that does not answer, and shows what the others find', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { app } = await check('![](/x.png)');
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		try {
			const answer = vi.fn(() => new Promise(() => {}));
			register(app, 'Test.Never', answer);
			await vi.advanceTimersByTimeAsync(9_000);
			expect(answer).toHaveBeenCalled();
			expect(panel(app)!.shadowRoot!.querySelector('.failed')).toBeNull();
			await vi.advanceTimersByTimeAsync(1_000);
		} finally {
			vi.useRealTimers();
		}
		await vi.waitFor(() => expect(inPanel(app, '.failed').textContent).toBe('The check “Test.Never” failed'));
		expect(rows(app)).toHaveLength(1);
		logged.mockRestore();
	});

	it('says that there are no checks when none is registered', async () => {
		const { app } = await check('![](/x.png)');
		for (const { alias } of app.registry.byType('accessibilityCheck' as never).get() as unknown as {
			alias: string;
		}[]) {
			app.registry.unregister(alias);
		}
		await vi.waitFor(() => expect(summary(app)).toBe('There are no checks'));
		expect(rows(app)).toEqual([]);
	});
});

describe('the list while things change', () => {
	const buttons = (app: GwAppElement) => [...panel(app)!.shadowRoot!.querySelectorAll<HTMLButtonElement>('li button')];
	const focused = (app: GwAppElement) => panel(app)!.shadowRoot!.activeElement;

	it('does not start the checks again for a choice while they run', async () => {
		const { app, editor } = await check('![](/x.png)');
		const answers: ((findings: unknown) => void)[] = [];
		register(app, 'Test.Slow', () => new Promise((resolve) => answers.push(resolve)));
		await vi.waitFor(() => expect(answers).toHaveLength(1));
		answers[0]!([]);
		await settle();
		editor.setText('a ![](/x.png)');
		await vi.waitFor(() => expect(answers).toHaveLength(2));
		buttons(app)[0]!.click();
		buttons(app)[0]!.click();
		await settle();
		expect(answers).toHaveLength(2);
	});

	it('says that the check is not complete, and does not give the all clear, when a check fails', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { app } = await check('fine');
		register(app, 'Test.Broken', () => {
			throw new Error('broken');
		});
		await vi.waitFor(() => expect(summary(app)).toBe('The check is not complete'));
		expect(inPanel(app, '[role=status]').textContent).toContain('The check “Test.Broken” failed');
		vi.restoreAllMocks();
	});

	it('keeps the focus on the same problem when another comes before it', async () => {
		const { app, editor } = await check('![](/x.png)');
		await vi.waitFor(() => expect(focused(app)).toBe(buttons(app)[0]));
		editor.setText('[here](/a)\n![](/x.png)');
		await vi.waitFor(() => expect(buttons(app)).toHaveLength(2));
		await vi.waitFor(() => expect(focused(app)?.textContent).toContain('no alt text'));
	});

	it('moves the focus to the next problem, and then to the summary, when the focused one goes', async () => {
		const { app, editor } = await check('![](/x.png)\n[here](/a)');
		await vi.waitFor(() => expect(focused(app)).toBe(buttons(app)[0]));
		editor.setText('[here](/a)');
		await vi.waitFor(() => expect(focused(app)?.textContent).toContain('vague'));
		editor.setText('');
		await vi.waitFor(() => expect(focused(app)?.id).toBe('summary'));
	});

	it('keeps the focus on a problem that changes places with another', async () => {
		const { app, editor } = await check('![](/x.png)\n[here](/a)');
		await vi.waitFor(() => expect(focused(app)).toBe(buttons(app)[0]));
		buttons(app)[1]!.focus();
		for (const text of ['[here](/a)\n![](/x.png)', '![](/x.png)\n[here](/a)']) {
			editor.setText(text);
			await vi.waitFor(() => expect(buttons(app)[0]!.textContent).toContain(text.startsWith('[') ? 'vague' : 'alt'));
			await vi.waitFor(() => expect(focused(app)?.textContent).toContain('vague'));
		}
	});

	it('leaves the focus in the text when the user went back before the first answer', async () => {
		const app = await mountApp(...textarea_, ...extensions);
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		app.textInput.current.get()!.setText('a');
		let answer!: (findings: unknown) => void;
		register(app, 'Test.Slow', () => new Promise((resolve) => (answer = resolve)));
		await app.commands.execute(CHECK, appHost(app));
		await vi.waitFor(() => expect(inPanel(app, '#summary').matches(':focus')).toBe(true));
		textarea(app).focus();
		answer(cow());
		await vi.waitFor(() => expect(buttons(app)).toHaveLength(1));
		await settle();
		expect(textarea(app).matches(':focus')).toBe(true);
	});

	it('fails a check whose places are not in the text', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { app } = await check('abc');
		for (const [alias, from, to] of [
			['Test.Before', -1, 1],
			['Test.Backwards', 2, 1],
			['Test.After', 0, 4],
		] as const) {
			register(app, alias, () => [{ from, to, message: 'm', repair: 'r' }]);
		}
		await vi.waitFor(() => expect(panel(app)!.shadowRoot!.querySelectorAll('.failed')).toHaveLength(3));
		expect(rows(app)).toEqual([]);
		vi.restoreAllMocks();
	});

	it('gives each check a source of its own', async () => {
		const { app } = await check('a');
		register(app, 'Test.Rude', (source) => {
			source.prose = '';
			return [];
		});
		const seen: string[] = [];
		register(app, 'Test.After', (source) => {
			seen.push(source.prose);
			return [];
		});
		await vi.waitFor(() => expect(seen.at(-1)).toBe('a'));
	});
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
		// The checks answer a moment later. A choice before that does nothing.
		await vi.waitFor(() => {
			inPanel<HTMLButtonElement>(app, 'li button').click();
			expect(editor.getSelection()).toEqual({ start: 2, end: 13 });
		});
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
