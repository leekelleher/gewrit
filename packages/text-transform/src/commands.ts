import { applyEdit, textInputCommand, stay } from '@gewrit/core';
import type { GwCommandApi, GwHostArgs } from '@gewrit/core';
import * as transform from './text.ts';

/**
 * A command that changes the selected text, or all of the text when only a caret is set. The editor keeps the change
 * in its undo stack. `change` returns `undefined` to leave the text as it is.
 */
const changeCommand = (change: (text: string, ctx: GwHostArgs) => string | undefined): GwCommandApi =>
	textInputCommand((editor, ctx) => {
		const { start, end } = editor.getSelection();
		const whole = start === end;
		const changed = change(whole ? editor.getText() : editor.getText().slice(start, end), ctx);
		if (changed === undefined) return;
		if (whole) editor.setSelection(0, editor.getText().length);
		editor.replaceSelection(changed);
	});

/**
 * A command that changes the case of the selected text, and keeps it selected. With only a caret it does nothing: it has
 * a shortcut, and a whole document is easy to change by accident.
 */
const caseCommand = (change: (text: string, culture: string) => string): GwCommandApi =>
	textInputCommand((editor) => {
		const { start: from, end: to } = editor.getSelection();
		if (from === to) return;
		applyEdit(editor, { from, to, insert: change(editor.getText().slice(from, to), culture()) });
	});

/** The language of the page: the culture for sorting and for case. */
const culture = (): string => document.documentElement.lang || 'en';

export const upperCase = caseCommand((text, culture) => text.toLocaleUpperCase(culture));

export const lowerCase = caseCommand((text, culture) => text.toLocaleLowerCase(culture));

export const encodeBase64 = changeCommand(transform.encodeBase64);

/** Text that is not Base64 stays as it is, and the user gets a message. */
export const decodeBase64 = changeCommand((text, { host }) => {
	try {
		return transform.decodeBase64(text);
	} catch {
		stay(host, { message: '#text_transform_base64_invalid', color: 'danger' });
		return undefined;
	}
});

export const sortLines = changeCommand((text) => transform.sortLines(text, culture()));

export const shuffleLines = changeCommand(transform.shuffleLines);
