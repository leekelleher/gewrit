import type { GwAppElement, GwTextInputApi } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { extensions } from './extension.ts';
import type { GwTextareaEngineElement } from './textarea-engine.element.ts';
import { deepQuery, mountApp, unmountApps } from '@gewrit/test-utils';

describe('gw-textarea-engine', () => {
	let app: GwAppElement;
	let element: GwTextareaEngineElement;
	let editor: GwTextInputApi;
	let area: HTMLTextAreaElement;

	beforeEach(async () => {
		app = await mountApp(...extensions);
		// The engine loads lazily.
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		element = deepQuery<GwTextareaEngineElement>(app.shadowRoot!, 'gw-textarea-engine')!;
		editor = app.textInput.current.get()!;
		area = element.shadowRoot!.querySelector('textarea')!;
	});

	afterEach(() => {
		unmountApps();
		vi.restoreAllMocks();
	});

	it('is the editor of the app, and takes the focus', () => {
		expect(editor.element).toBe(element);
		expect(element.shadowRoot!.activeElement).toBe(area);
	});

	it('grows with its text where a custom property asks for it, and not otherwise', () => {
		expect(getComputedStyle(area).fieldSizing).toBe('fixed');
		app.style.setProperty('--gw-editor-engine-field-sizing', 'content');
		expect(getComputedStyle(area).fieldSizing).toBe('content');
	});

	it('takes no changes while the app boots', async () => {
		let finish!: () => void;
		const started = new Promise<void>((resolve) => (finish = resolve));
		app.registry.register({
			type: 'entryPoint',
			alias: 'Test.EntryPoint.Slow',
			name: 'Slow',
			api: async () => ({ default: { onInit: () => started } }),
		});
		const booted = app.boot({ packages: [], settings: {} });
		await vi.waitFor(() => expect(area.readOnly).toBe(true));
		editor.replaceSelection('lost');
		expect(area.value).toBe('');
		finish();
		await booted;
		await vi.waitFor(() => expect(area.readOnly).toBe(false));
		editor.replaceSelection('kept');
		expect(area.value).toBe('kept');
	});

	it('labels the textarea', async () => {
		// The terms load lazily.
		await vi.waitFor(() => expect(area.getAttribute('aria-label')).toBe('Editor'));
	});

	it('has a placeholder', async () => {
		await vi.waitFor(() => expect(area.placeholder).toBe('Write wonderful words…'));
	});

	it('clears the editor of the app when it disconnects', () => {
		element.remove();
		expect(app.textInput.current.get()).toBeUndefined();
	});

	it('leaves the editor of the app alone when another editor took over', () => {
		const other = {
			element: document.createElement('div'),
			text: { get: () => '', subscribe: () => () => {} },
			getText: () => '',
		} as unknown as GwTextInputApi;
		app.textInput.current.set(other);
		element.remove();
		expect(app.textInput.current.get()).toBe(other);
	});

	it('works without an app', async () => {
		const loose = document.createElement('gw-textarea-engine');
		document.body.append(loose);
		await loose.updateComplete;
		loose.remove();
	});

	it('publishes itself again when it is connected again', () => {
		const parent = element.parentNode!;
		element.remove();
		parent.append(element);
		expect(app.textInput.current.get()).toBe(editor);
	});

	describe('text', () => {
		it('follows what the user types', async () => {
			await userEvent.keyboard('Hi');
			expect(editor.getText()).toBe('Hi');
			expect(editor.text.get()).toBe('Hi');
		});

		it('sets the text, with the caret at the start', () => {
			editor.setText('one\ntwo');
			expect(area.value).toBe('one\ntwo');
			expect(editor.text.get()).toBe('one\ntwo');
			expect(editor.getSelection()).toEqual({ start: 0, end: 0 });
		});

		it('selects a range', () => {
			editor.setText('abcdef');
			editor.setSelection(1, 4);
			expect(editor.getSelection()).toEqual({ start: 1, end: 4 });
		});

		it('replaces the selection, and the caret goes after the new text', () => {
			editor.setText('abcdef');
			editor.setSelection(1, 3);
			editor.replaceSelection('XYZ');
			expect(editor.getText()).toBe('aXYZdef');
			expect(editor.text.get()).toBe('aXYZdef');
			expect(editor.getSelection()).toEqual({ start: 4, end: 4 });
		});

		it('keeps the edit in the undo history', async () => {
			editor.setText('abc');
			editor.setSelection(3, 3);
			editor.replaceSelection('d');
			await userEvent.keyboard('{Control>}z{/Control}');
			expect(editor.getText()).toBe('abc');
		});

		it('still replaces the selection when execCommand does not work', () => {
			vi.spyOn(document, 'execCommand').mockReturnValue(false);
			editor.setText('abcdef');
			editor.setSelection(1, 3);
			editor.replaceSelection('XYZ');
			expect(editor.getText()).toBe('aXYZdef');
			expect(editor.text.get()).toBe('aXYZdef');
			expect(editor.getSelection()).toEqual({ start: 4, end: 4 });
		});

		it('still replaces the selection when execCommand throws', () => {
			vi.spyOn(document, 'execCommand').mockImplementation(() => {
				throw new Error('nope');
			});
			editor.setText('abc');
			editor.replaceSelection('X');
			expect(editor.getText()).toBe('Xabc');
		});

		it('focuses', () => {
			(document.activeElement as HTMLElement | null)?.blur();
			editor.focus();
			expect(element.shadowRoot!.activeElement).toBe(area);
		});
	});

	describe('edit mode', () => {
		it('starts in edit mode', () => {
			expect(editor.editing.get()).toBe(true);
		});

		it('is left with Escape, and entered again with any other key', async () => {
			await userEvent.keyboard('{Escape}');
			expect(editor.editing.get()).toBe(false);
			await userEvent.keyboard('a');
			expect(editor.editing.get()).toBe(true);
		});

		it('is entered again with a click', async () => {
			await userEvent.keyboard('{Escape}');
			area.click();
			expect(editor.editing.get()).toBe(true);
		});

		it('does not change with a modifier key, so that Shift+Tab can move the focus back', async () => {
			await userEvent.keyboard('{Escape}');
			for (const key of ['Shift', 'Control', 'Alt', 'Meta']) {
				area.dispatchEvent(new KeyboardEvent('keydown', { key }));
				expect(editor.editing.get()).toBe(false);
			}
		});

		it('does not change with Tab', async () => {
			await userEvent.keyboard('{Escape}');
			area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
			expect(editor.editing.get()).toBe(false);
			area.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
			area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
			expect(editor.editing.get()).toBe(true);
		});
	});
});

describe('the text workspace', () => {
	afterEach(unmountApps);

	it('shows in place of the empty workspace, with the engine in it', async () => {
		const app = await mountApp(...extensions);
		await vi.waitFor(() => expect(deepQuery(app.shadowRoot!, 'gw-textarea-engine')).not.toBeNull());
		expect(deepQuery(app.shadowRoot!, 'gw-text-workspace')).not.toBeNull();
		expect(deepQuery(app.shadowRoot!, 'gw-empty-workspace')).toBeNull();
	});
});
