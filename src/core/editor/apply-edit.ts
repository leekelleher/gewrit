import type { GwEditorApi, GwEditorSelection } from './editor-context.ts';

/** Replace `text.slice(from, to)` with `insert`. */
export interface GwTextEdit {
	from: number;
	to: number;
	insert: string;
	/** Where to select afterwards. Without it, the selection stays where it was, moved by the edit. */
	selection?: GwEditorSelection;
}

/** Apply an edit through the editor API. The replacement is one undo step. */
export function applyEdit(editor: GwEditorApi, { from, to, insert, selection }: GwTextEdit): void {
	const caret = editor.getSelection();
	editor.setSelection(from, to);
	editor.replaceSelection(insert);
	const shift = (position: number) => (position >= to ? position + insert.length - (to - from) : position);
	editor.setSelection(
		...(selection ? ([selection.start, selection.end] as const) : ([shift(caret.start), shift(caret.end)] as const)),
	);
}
