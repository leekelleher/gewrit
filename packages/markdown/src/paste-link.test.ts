import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensions as textarea } from '@gewrit/text/extension';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import entry from './paste-link.entry.ts';
import { extensions as markdown } from './extension.ts';

const URL = 'https://example.com';

/** Paste text on an element, as the browser does. Returns whether the event was taken. */
function paste(target: EventTarget, text: string): boolean {
	const clipboardData = new DataTransfer();
	clipboardData.setData('text/plain', text);
	const options = { clipboardData, bubbles: true, composed: true, cancelable: true };
	return !target.dispatchEvent(new ClipboardEvent('paste', options));
}

const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit) =>
	document.body.dispatchEvent(new KeyboardEvent(type, { bubbles: true, ...init }));

describe('paste a link', () => {
	let app: GwAppElement;
	let editor: GwTextInputApi;

	beforeEach(async () => {
		app = await mountApp(...textarea, ...markdown);
		// The engine loads lazily.
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		editor = app.textInput.current.get()!;
		editor.setText('a cow');
		editor.setSelection(2, 5);
		await app.entryPoints.start();
	});

	afterEach(async () => {
		await app.entryPoints.stop();
		unmountApps();
	});

	const area = () => editor.element.shadowRoot!.querySelector('textarea')!;

	it('makes the selection a link', async () => {
		expect(paste(area(), URL)).toBe(true);
		expect(editor.getText()).toBe(`a [cow](${URL})`);
	});

	it('leaves other text to the browser', async () => {
		expect(paste(area(), 'bull')).toBe(false);
		expect(editor.getText()).toBe('a cow');
	});

	it('leaves a paste outside the text alone', () => {
		expect(paste(document.body, URL)).toBe(false);
		expect(editor.getText()).toBe('a cow');
	});

	it('is plain with Shift, as in Ctrl+Shift+V, until the key is up again', () => {
		key('keydown', { key: 'V', ctrlKey: true, shiftKey: true });
		expect(paste(area(), URL)).toBe(false);
		key('keyup', { key: 'V' });
		expect(paste(area(), URL)).toBe(true);
	});

	it('is not plain with Shift+Insert, which is a normal paste', () => {
		key('keydown', { key: 'Insert', shiftKey: true });
		expect(paste(area(), URL)).toBe(true);
	});

	it('is plain in a one-line field', () => {
		const input = document.createElement('input');
		editor.element.shadowRoot!.append(input);
		expect(paste(input, URL)).toBe(false);
		input.remove();
	});

	it('stops listening when it is cleaned up', () => {
		const add = vi.spyOn(document, 'addEventListener');
		const remove = vi.spyOn(document, 'removeEventListener');
		const cleanup = entry.onInit({ consume: () => app.textInput } as never) as () => void;
		cleanup();
		expect(remove.mock.calls).toEqual(add.mock.calls);
		expect(add.mock.calls.map(([type]) => type)).toEqual(['paste', 'keydown', 'keyup']);
		vi.restoreAllMocks();
	});
});
