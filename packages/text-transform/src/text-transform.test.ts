import { State } from '@gewrit/core';
import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { extensions as textTransform } from './extension.ts';

let app: GwAppElement;
let editor: GwTextInputApi;

beforeEach(async () => {
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...textTransform);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	editor = app.textInput.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem('gewrit:settings');
});

const run = (alias: string) => app.commands.execute(`Gw.Command.TextTransform.${alias}`, editor.element);

describe('the commands that change text', () => {
	const select = (text: string, start: number, end: number) => {
		editor.setText(text);
		editor.setSelection(start, end);
	};

	it('change all of the text when there is only a caret', async () => {
		select('b\na\nc', 2, 2);
		await run('SortLines');
		expect(editor.getText()).toBe('a\nb\nc');
	});

	it('change the selected text alone', async () => {
		select('keep\nc\nb\na\nkeep', 5, 10);
		await run('SortLines');
		expect(editor.getText()).toBe('keep\na\nb\nc\nkeep');
	});

	it('sort in the order of the language of the page', async () => {
		document.documentElement.lang = 'da';
		select('å\nz\na', 0, 0);
		await run('SortLines');
		document.documentElement.lang = '';
		expect(editor.getText()).toBe('a\nz\nå');
	});

	it('sort in English when the page names no language', async () => {
		document.documentElement.lang = '';
		select('b\na', 0, 0);
		await run('SortLines');
		expect(editor.getText()).toBe('a\nb');
	});

	it('shuffle the lines', async () => {
		const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`);
		select(lines.join('\n'), 0, 0);
		await run('ShuffleLines');
		expect(editor.getText()).not.toBe(lines.join('\n'));
		expect(editor.getText().split('\n').sort()).toEqual([...lines].sort());
	});

	it('encode to Base64 and decode from it', async () => {
		select('Hello', 0, 0);
		await run('EncodeBase64');
		expect(editor.getText()).toBe('SGVsbG8=');
		await run('DecodeBase64');
		expect(editor.getText()).toBe('Hello');
	});

	it('leave text that is not Base64 as it is, and tell the user', async () => {
		select('not base64!', 4, 11);
		await run('DecodeBase64');
		expect(editor.getText()).toBe('not base64!');
		const [toast] = app.notifications.entries.get();
		expect(toast?.element).toHaveProperty('message', '#text_transform_base64_invalid');
		expect(toast?.element).toHaveProperty('color', 'danger');
	});

	it('do nothing when they are run by hand without an editor', async () => {
		const { sortLines } = await import('./commands.ts');
		const consume = () => ({ current: new State<GwTextInputApi | undefined>(undefined) });
		expect(await sortLines.execute({ host: editor.element, consume: consume as never })).toBeUndefined();
	});
});

describe('the commands', () => {
	it('do nothing without an editor', async () => {
		editor.setText('b\na');
		app.textInput.current.set(undefined);
		await run('SortLines');
		expect(editor.getText()).toBe('b\na');
	});
});

describe('the case commands', () => {
	const convert = async (alias: string, text: string, start = 0, end = text.length) => {
		editor.setText(text);
		editor.setSelection(start, end);
		await run(alias);
		return { text: editor.getText(), selection: editor.getSelection() };
	};

	it('change the selection alone, and keep it selected', async () => {
		expect(await convert('UpperCase', 'one two three', 4, 7)).toEqual({
			text: 'one TWO three',
			selection: { start: 4, end: 7 },
		});
		expect(await convert('LowerCase', 'ONE TWO THREE', 4, 7)).toEqual({
			text: 'ONE two THREE',
			selection: { start: 4, end: 7 },
		});
	});

	it('change nothing when there is only a caret', async () => {
		expect(await convert('UpperCase', 'one', 1, 1)).toEqual({ text: 'one', selection: { start: 1, end: 1 } });
		expect(await convert('LowerCase', 'ONE', 1, 1)).toEqual({ text: 'ONE', selection: { start: 1, end: 1 } });
	});

	it('keep all of a text that grows selected', async () => {
		expect(await convert('UpperCase', 'ß!', 0, 1)).toEqual({ text: 'SS!', selection: { start: 0, end: 2 } });
	});

	it('follow the language of the page', async () => {
		document.documentElement.lang = 'tr';
		const upper = await convert('UpperCase', 'i');
		const lower = await convert('LowerCase', 'I');
		document.documentElement.lang = '';
		expect([upper.text, lower.text]).toEqual(['İ', 'ı']);
	});
});
