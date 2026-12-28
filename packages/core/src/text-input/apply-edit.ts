import type { GwTextInputApi, GwTextInputSelection } from './text-input-context.ts';

/** Replace `text.slice(from, to)` with `insert`. */
export interface GwTextEdit {
	from: number;
	to: number;
	insert: string;
	/** Where to select afterwards. Without it, the selection stays where it was, moved by the edit. */
	selection?: GwTextInputSelection;
}

/** Apply an edit through the text input API. The replacement is one undo step. */
export function applyEdit(input: GwTextInputApi, { from, to, insert, selection }: GwTextEdit): void {
	const caret = input.getSelection();
	input.setSelection(from, to);
	input.replaceSelection(insert);
	const shift = (position: number) => (position >= to ? position + insert.length - (to - from) : position);
	input.setSelection(
		...(selection ? ([selection.start, selection.end] as const) : ([shift(caret.start), shift(caret.end)] as const)),
	);
}
