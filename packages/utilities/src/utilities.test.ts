import { State } from '@gewrit/core';
import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { extensions as utilities } from './extension.ts';

let app: GwAppElement;
let editor: GwTextInputApi;

beforeEach(async () => {
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...utilities);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	editor = app.textInput.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem('gewrit:settings');
});

const run = (alias: string) => app.commands.execute(`Gw.Command.Utilities.${alias}`, editor.element);

describe('Insert date and time', () => {
	it('writes the date and the time at the caret, in the format of the setting', async () => {
		editor.setText('now: ');
		editor.setSelection(5, 5);
		await run('InsertDateTime');
		expect(editor.getText()).toMatch(/^now: \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);

		app.settings.set('utilities.dateFormat', 'date');
		editor.setText('');
		await run('InsertDateTime');
		expect(editor.getText()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('follows the language of the page in the locale format', async () => {
		document.documentElement.lang = 'da';
		app.settings.set('utilities.dateFormat', 'locale');
		await run('InsertDateTime');
		document.documentElement.lang = '';
		expect(editor.getText()).toMatch(/^\d{1,2}\. \w+\.? \d{4}/);
	});

	it('replaces the selected text', async () => {
		editor.setText('today XX');
		editor.setSelection(6, 8);
		app.settings.set('utilities.dateFormat', 'date');
		await run('InsertDateTime');
		expect(editor.getText()).toMatch(/^today \d{4}-\d{2}-\d{2}$/);
	});
});

describe('Insert UUID', () => {
	it('writes a version 4 UUID, a new one each time', async () => {
		await run('InsertUuid');
		const first = editor.getText();
		expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		editor.setText('');
		await run('InsertUuid');
		expect(editor.getText()).not.toBe(first);
	});
});

describe('Insert password', () => {
	it('writes a password of the length of the setting', async () => {
		await run('InsertPassword');
		expect(editor.getText()).toMatch(/^[a-zA-Z0-9%+\-./:=@_]{12}$/);
		editor.setText('');
		app.settings.set('utilities.passwordLength', 30);
		await run('InsertPassword');
		expect(editor.getText()).toHaveLength(30);
	});
});

describe('Insert passphrase', () => {
	it('writes the number of words of the setting, from the word list', async () => {
		await run('InsertPassphrase');
		expect(editor.getText().split(' ')).toHaveLength(6);
		editor.setText('');
		app.settings.set('utilities.passphraseWords', 3);
		await run('InsertPassphrase');
		expect(editor.getText()).toMatch(/^[\w-]+ [\w-]+ [\w-]+$/);
	});
});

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
		expect(toast?.element).toHaveProperty('message', '#utilities_base64_invalid');
		expect(toast?.element).toHaveProperty('color', 'danger');
	});

	it('do nothing without an editor', async () => {
		select('b\na', 0, 0);
		app.textInput.current.set(undefined);
		await run('SortLines');
		expect(editor.getText()).toBe('b\na');
	});

	it('do nothing when they are run by hand without an editor', async () => {
		const { sortLines } = await import('./commands.ts');
		const consume = () => ({ current: new State<GwTextInputApi | undefined>(undefined) });
		expect(await sortLines.execute({ host: editor.element, consume: consume as never })).toBeUndefined();
	});
});

describe('the commands', () => {
	it('are available while there is an editor, and not before', async () => {
		const states: boolean[] = [];
		const stop = app.commands
			.isAvailable('Gw.Command.Utilities.InsertUuid', editor.element)
			.subscribe((enabled) => states.push(enabled));
		// The condition answers a moment later.
		await vi.waitFor(() => expect(states.at(-1)).toBe(true));
		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(states.at(-1)).toBe(false));
		stop();
	});

	it('do nothing without an editor', async () => {
		app.textInput.current.set(undefined);
		await run('InsertUuid');
		expect(editor.getText()).toBe('');
	});
});
