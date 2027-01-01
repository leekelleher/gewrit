import type { GwAppElement, GwHostArgs, GwTextInputApi } from '@gewrit/core';
import { GW_TEXT_INPUT_CONTEXT, State } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { extensions as textarea } from '@gewrit/text/extension';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import { bold, enter } from './commands.ts';
import icons from './icons.ts';
import { extensions as markdown } from './extension.ts';

const MOD = /mac|iphone|ipad/i.test(navigator.platform) ? 'Meta' : 'Control';

describe('the markdown package, in an app with the textarea editor', () => {
	let app: GwAppElement;
	let editor: GwTextInputApi;

	beforeEach(async () => {
		app = await mountApp(...textarea, ...markdown);
		// The engine loads lazily.
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		editor = app.textInput.current.get()!;
	});

	afterEach(unmountApps);

	// In the keyboard syntax, '[[' is a literal '['.
	const mod = (key: string) => userEvent.keyboard(`{${MOD}>}${key === '[' ? '[[' : key}{/${MOD}}`);

	it('makes the selection bold, and takes it off again', async () => {
		editor.setText('a word here');
		editor.setSelection(2, 6);
		await mod('b');
		expect(editor.getText()).toBe('a **word** here');
		expect(editor.getSelection()).toEqual({ start: 4, end: 8 });
		await mod('b');
		expect(editor.getText()).toBe('a word here');
		expect(editor.getSelection()).toEqual({ start: 2, end: 6 });
	});

	it('makes the selection italic', async () => {
		editor.setText('a word here');
		editor.setSelection(2, 6);
		await mod('i');
		expect(editor.getText()).toBe('a _word_ here');
	});

	it('makes a list of the line, and a quote of it, with two-step shortcuts', async () => {
		const chord = async (key: string) => {
			await mod('k');
			await userEvent.keyboard(key);
		};
		editor.setText('one');
		await chord('8');
		await vi.waitFor(() => expect(editor.getText()).toBe('- one'));
		await chord('7');
		await vi.waitFor(() => expect(editor.getText()).toBe('1. one'));
		await chord('.');
		await vi.waitFor(() => expect(editor.getText()).toBe('> 1. one'));
	});

	it('undoes a formatting change in one step', async () => {
		editor.setText('a word here');
		editor.setSelection(2, 6);
		await mod('b');
		await mod('z');
		expect(editor.getText()).toBe('a word here');
	});

	it('continues a list on Enter', async () => {
		await userEvent.keyboard('- one{Enter}two{Enter}');
		expect(editor.getText()).toBe('- one\n- two\n- ');
		expect(editor.getSelection()).toEqual({ start: 14, end: 14 });
	});

	it('continues a numbered list on Enter', async () => {
		await userEvent.keyboard('1. one{Enter}');
		expect(editor.getText()).toBe('1. one\n2. ');
	});

	it('keeps Shift+Enter a plain new line', async () => {
		await userEvent.keyboard('- one{Shift>}{Enter}{/Shift}');
		expect(editor.getText()).toBe('- one\n');
	});

	it('leaves Tab and Shift+Tab to the browser', async () => {
		editor.setText('  a');
		editor.setSelection(3, 3);
		await userEvent.keyboard('{Tab}');
		expect(editor.getText()).toBe('  a');
		expect(editor.element.shadowRoot!.activeElement).toBeNull();
		editor.focus();
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(editor.getText()).toBe('  a');
	});

	it('indents and unindents the line with Mod+] and Mod+[', async () => {
		editor.setText('one');
		editor.setSelection(3, 3);
		await mod(']');
		expect(editor.getText()).toBe('  one');
		await mod('[');
		expect(editor.getText()).toBe('one');
		// A line without an indent stays as it is.
		await mod('[');
		expect(editor.getText()).toBe('one');
	});

	it('indents and unindents the line with a chord of Mod+K and an arrow', async () => {
		editor.setText('one');
		editor.setSelection(3, 3);
		await mod('k');
		await userEvent.keyboard('{ArrowRight}');
		expect(editor.getText()).toBe('  one');
		await mod('k');
		await userEvent.keyboard('{ArrowLeft}');
		expect(editor.getText()).toBe('one');
	});

	it('is available while there is an editor', async () => {
		const enabled = app.commands.isAvailable('Gw.Command.Markdown.Bold', editor.element);
		const stop = enabled.subscribe(() => {});
		await vi.waitFor(() => expect(enabled.get()).toBe(true));
		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(enabled.get()).toBe(false));
		stop();
	});
});

describe('the markdown commands', () => {
	it('do nothing without an editor', () => {
		const holder = { current: new State<GwTextInputApi | undefined>(undefined) };
		const ctx = {
			host: document.body,
			consume: (context: unknown) => {
				expect(context).toBe(GW_TEXT_INPUT_CONTEXT);
				return holder;
			},
		} as unknown as GwHostArgs;
		expect(() => bold.execute(ctx)).not.toThrow();
		expect(() => enter.execute(ctx)).not.toThrow();
	});
});

describe('the icons of the markdown commands', () => {
	it('has an icon for each command, and all of them are drawn', () => {
		const used = markdown.flatMap((manifest) => (manifest.type === 'command' ? [manifest.meta?.icon] : []));
		expect(used).toEqual([
			'bold',
			'italic',
			'code',
			'link',
			'heading',
			'list',
			'list-ordered',
			'text-quote',
			'indent',
			'unindent',
			'enter',
		]);
		for (const name of used) expect(icons[name as keyof typeof icons]).toContain('<svg');
	});
});
