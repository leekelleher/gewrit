import { applyEdit, textInputCommand } from '@gewrit/core';
import type { GwCommandApi, GwTextInputSelection } from '@gewrit/core';
import { toggleCode } from './code.ts';
import { insertLink } from './link.ts';
import { indentLine, insertTab, newLine, toggleWrap, unindentLine } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

/** A command that edits the text of the active editor. It runs only while there is an editor. */
function textCommand(transform: (text: string, selection: GwTextInputSelection) => TextEdit | undefined): GwCommandApi {
	return textInputCommand((editor) => {
		const edit = transform(editor.getText(), editor.getSelection());
		if (edit) applyEdit(editor, edit);
	});
}

export const bold = textCommand((text, selection) => toggleWrap(text, selection, '**'));
export const italic = textCommand((text, selection) => toggleWrap(text, selection, '_'));
export const code = textCommand(toggleCode);
export const link = textCommand(insertLink);
export const indent = textCommand(indentLine);
export const unindent = textCommand(unindentLine);
export const tab = textCommand(insertTab);
export const enter = textCommand(newLine);
