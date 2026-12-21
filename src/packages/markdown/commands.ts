import { applyEdit, editorCommand } from '@gewrit/core';
import type { GwCommandApi, GwEditorSelection } from '@gewrit/core';
import { indentLine, insertTab, newLine, toggleWrap, unindentLine } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

/** A command that edits the text of the active editor. It is enabled while there is an editor. */
function textCommand(transform: (text: string, selection: GwEditorSelection) => TextEdit | undefined): GwCommandApi {
	return editorCommand((editor) => {
		const edit = transform(editor.getText(), editor.getSelection());
		if (edit) applyEdit(editor, edit);
	});
}

export const bold = textCommand((text, selection) => toggleWrap(text, selection, '**'));
export const italic = textCommand((text, selection) => toggleWrap(text, selection, '_'));
export const indent = textCommand(indentLine);
export const unindent = textCommand(unindentLine);
export const tab = textCommand(insertTab);
export const enter = textCommand(newLine);
