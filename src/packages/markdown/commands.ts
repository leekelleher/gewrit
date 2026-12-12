import { GW_EDITOR_CONTEXT, select } from '@gewrit/core';
import type { GwCommandApi, GwEditorApi, GwEditorSelection } from '@gewrit/core';
import { indentLine, insertTab, newLine, toggleWrap, unindentLine } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

/** Apply an edit through the editor API. The replacement is one undo step. */
function applyEdit(editor: GwEditorApi, edit: TextEdit): void {
	editor.setSelection(edit.from, edit.to);
	editor.replaceSelection(edit.insert);
	editor.setSelection(edit.selection.start, edit.selection.end);
}

/** A command that edits the text of the active editor. It is enabled while there is an editor. */
function editorCommand(transform: (text: string, selection: GwEditorSelection) => TextEdit | undefined): GwCommandApi {
	return {
		execute({ consume }) {
			const editor = consume(GW_EDITOR_CONTEXT).current.get();
			if (!editor) return;
			const edit = transform(editor.getText(), editor.getSelection());
			if (edit) applyEdit(editor, edit);
		},
		isEnabled({ consume }) {
			return select(consume(GW_EDITOR_CONTEXT).current, (editor) => editor !== undefined);
		},
	};
}

export const bold = editorCommand((text, selection) => toggleWrap(text, selection, '**'));
export const italic = editorCommand((text, selection) => toggleWrap(text, selection, '_'));
export const indent = editorCommand(indentLine);
export const unindent = editorCommand(unindentLine);
export const tab = editorCommand(insertTab);
export const enter = editorCommand(newLine);
