import type { GwAppElement, GwEditorApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, unmountApps } from '../test-utils.ts';
import { extensions as textarea } from '../textarea/index.ts';
import { extensions as utilities } from './index.ts';

let app: GwAppElement;
let editor: GwEditorApi;

beforeEach(async () => {
	localStorage.removeItem('gewrit:settings');
	app = await mountApp(...textarea, ...utilities);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	editor = app.editor.current.get()!;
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

describe('the commands', () => {
	it('are enabled while there is an editor, and not before', async () => {
		const states: boolean[] = [];
		const stop = app.commands
			.isEnabled('Gw.Command.Utilities.InsertUuid', editor.element)
			.subscribe((enabled) => states.push(enabled));
		// The command loads lazily.
		await vi.waitFor(() => expect(states.at(-1)).toBe(true));
		app.editor.current.set(undefined);
		await vi.waitFor(() => expect(states.at(-1)).toBe(false));
		stop();
	});

	it('do nothing without an editor', async () => {
		app.editor.current.set(undefined);
		await run('InsertUuid');
		expect(editor.getText()).toBe('');
	});
});
