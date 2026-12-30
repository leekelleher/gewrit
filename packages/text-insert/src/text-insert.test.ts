import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { extensions as textInsert } from './extension.ts';

let app: GwAppElement;
let editor: GwTextInputApi;

beforeEach(async () => {
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...textInsert);
	await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
	editor = app.textInput.current.get()!;
});

afterEach(() => {
	unmountApps();
	localStorage.removeItem('gewrit:settings');
});

const run = (alias: string) => app.commands.execute(`Gw.Command.TextInsert.${alias}`, editor.element);

describe('Insert current date and time', () => {
	it('writes the date and the time at the caret, in the format of the setting', async () => {
		editor.setText('now: ');
		editor.setSelection(5, 5);
		await run('DateTime');
		expect(editor.getText()).toMatch(/^now: \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);

		app.settings.set('text-insert.dateFormat', 'date');
		editor.setText('');
		await run('DateTime');
		expect(editor.getText()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('follows the language of the page in the locale format', async () => {
		document.documentElement.lang = 'da';
		app.settings.set('text-insert.dateFormat', 'locale');
		await run('DateTime');
		document.documentElement.lang = '';
		expect(editor.getText()).toMatch(/^\d{1,2}\. \w+\.? \d{4}/);
	});

	it('replaces the selected text', async () => {
		editor.setText('today XX');
		editor.setSelection(6, 8);
		app.settings.set('text-insert.dateFormat', 'date');
		await run('DateTime');
		expect(editor.getText()).toMatch(/^today \d{4}-\d{2}-\d{2}$/);
	});
});

describe('Insert generated UUID', () => {
	it('writes a version 4 UUID, a new one each time', async () => {
		await run('Uuid');
		const first = editor.getText();
		expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		editor.setText('');
		await run('Uuid');
		expect(editor.getText()).not.toBe(first);
	});
});

describe('Insert random password', () => {
	it('writes a password of the length of the setting', async () => {
		await run('Password');
		expect(editor.getText()).toMatch(/^[a-zA-Z0-9%+\-./:=@_]{12}$/);
		editor.setText('');
		app.settings.set('text-insert.passwordLength', 30);
		await run('Password');
		expect(editor.getText()).toHaveLength(30);
	});
});

describe('Insert random passphrase', () => {
	it('writes the number of words of the setting, from the word list', async () => {
		await run('Passphrase');
		expect(editor.getText().split(' ')).toHaveLength(6);
		editor.setText('');
		app.settings.set('text-insert.passphraseWords', 3);
		await run('Passphrase');
		expect(editor.getText()).toMatch(/^[\w-]+ [\w-]+ [\w-]+$/);
	});
});

describe('the commands', () => {
	it('are available while there is an editor, and not before', async () => {
		const states: boolean[] = [];
		const stop = app.commands
			.isAvailable('Gw.Command.TextInsert.Uuid', editor.element)
			.subscribe((enabled) => states.push(enabled));
		// The condition answers a moment later.
		await vi.waitFor(() => expect(states.at(-1)).toBe(true));
		app.textInput.current.set(undefined);
		await vi.waitFor(() => expect(states.at(-1)).toBe(false));
		stop();
	});

	it('do nothing without an editor', async () => {
		app.textInput.current.set(undefined);
		await run('Uuid');
		expect(editor.getText()).toBe('');
	});
});
