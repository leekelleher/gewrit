import type { GwTextInputApi } from '@gewrit/core';

/**
 * What shows the text of the document manager: an editor engine, or a workspace that shows it in its own way.
 * A view reports what the user changes with `edit()` of the manager.
 */
export interface GwDocumentView {
	readonly element: HTMLElement;
	focus(): void;
	/** Show this text. With `keep`, it came from another tab: keep the caret where it is. */
	setText(text: string, options?: { keep?: boolean }): void;
	/** A filename for the first save. A view that has it also says that the collection of the document is fixed. */
	suggestId?(): string;
}

/** The view of an editor engine. */
export const textInputView = (editor: GwTextInputApi): GwDocumentView => ({
	element: editor.element,
	focus: () => editor.focus(),
	setText(text, { keep = false } = {}) {
		if (!keep) return editor.setText(text);
		const { start, end } = editor.getSelection();
		editor.setText(text);
		editor.setSelection(Math.min(start, text.length), Math.min(end, text.length));
	},
});
