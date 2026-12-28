import { describe, expect, it } from 'vitest';
import { applyEdit } from './apply-edit.ts';
import type { GwTextInputApi } from './text-input-context.ts';

/** An editor that keeps text and a selection, as far as `applyEdit` needs. */
function fakeEditor(text: string, start: number, end: number) {
	const state = { text, start, end };
	const editor = {
		getSelection: () => ({ start: state.start, end: state.end }),
		setSelection(from: number, to: number) {
			state.start = from;
			state.end = to;
		},
		replaceSelection(insert: string) {
			state.text = state.text.slice(0, state.start) + insert + state.text.slice(state.end);
			state.end = state.start + insert.length;
		},
	} as unknown as GwTextInputApi;
	return { editor, state };
}

describe('applyEdit', () => {
	it('replaces the range, and selects what the edit says', () => {
		const { editor, state } = fakeEditor('hello world', 0, 5);
		applyEdit(editor, { from: 0, to: 5, insert: '**hello**', selection: { start: 2, end: 7 } });
		expect(state).toEqual({ text: '**hello** world', start: 2, end: 7 });
	});

	it('keeps the caret where it was, moved by the edit, without a selection', () => {
		const after = fakeEditor('abc def', 6, 6);
		applyEdit(after.editor, { from: 0, to: 3, insert: 'x' });
		expect(after.state).toEqual({ text: 'x def', start: 4, end: 4 });
		const before = fakeEditor('abc def', 0, 0);
		applyEdit(before.editor, { from: 4, to: 7, insert: 'longer' });
		expect(before.state).toEqual({ text: 'abc longer', start: 0, end: 0 });
	});
});
