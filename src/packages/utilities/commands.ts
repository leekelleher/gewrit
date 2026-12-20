import { GW_EDITOR_CONTEXT, GW_SETTINGS_CONTEXT, select, stay } from '@gewrit/core';
import type { GwCommandApi, GwCommandContext, GwEditorApi } from '@gewrit/core';
import { formatDateTime } from './format.ts';
import { generatePassphrase, generatePassword } from './generate.ts';
import * as transform from './text.ts';

/** A command that works on the active editor. It is enabled while there is one. */
function editorCommand(run: (editor: GwEditorApi, ctx: GwCommandContext) => void | Promise<void>): GwCommandApi {
	return {
		execute(ctx) {
			const editor = ctx.consume(GW_EDITOR_CONTEXT).current.get();
			return editor ? run(editor, ctx) : undefined;
		},
		isEnabled({ consume }) {
			return select(consume(GW_EDITOR_CONTEXT).current, (editor) => editor !== undefined);
		},
	};
}

/** A command that puts text at the caret of the active editor. */
const insertCommand = (write: (ctx: GwCommandContext) => string | Promise<string>): GwCommandApi =>
	editorCommand(async (editor, ctx) => editor.replaceSelection(await write(ctx)));

/**
 * A command that changes the selected text, or all of the text when only a caret is set. The editor keeps the change
 * in its undo stack. `change` returns `undefined` to leave the text as it is.
 */
const changeCommand = (change: (text: string, ctx: GwCommandContext) => string | undefined): GwCommandApi =>
	editorCommand((editor, ctx) => {
		const { start, end } = editor.getSelection();
		const whole = start === end;
		const changed = change(whole ? editor.getText() : editor.getText().slice(start, end), ctx);
		if (changed === undefined) return;
		if (whole) editor.setSelection(0, editor.getText().length);
		editor.replaceSelection(changed);
	});

/** The language of the page: the culture for dates and for sorting. */
const culture = (): string => document.documentElement.lang || 'en';

const setting = ({ consume }: GwCommandContext, key: string): number => Number(consume(GW_SETTINGS_CONTEXT).get(key));

/** The date and time now, written as the setting `utilities.dateFormat` says. */
export const insertDateTime = insertCommand(({ consume }) =>
	formatDateTime(new Date(), String(consume(GW_SETTINGS_CONTEXT).get('utilities.dateFormat')), culture()),
);

/** A random UUID (version 4). The browser offers `crypto.randomUUID()` on secure origins only: https and localhost. */
export const insertUuid = insertCommand(() => crypto.randomUUID());

/** A password of the length of the setting `utilities.passwordLength`. */
export const insertPassword = insertCommand((ctx) => generatePassword(setting(ctx, 'utilities.passwordLength')));

/** A passphrase of the number of words of the setting `utilities.passphraseWords`. The word list loads on first use. */
export const insertPassphrase = insertCommand(async (ctx) =>
	generatePassphrase((await import('./wordlist.ts')).default, setting(ctx, 'utilities.passphraseWords')),
);

export const encodeBase64 = changeCommand(transform.encodeBase64);

/** Text that is not Base64 stays as it is, and the user gets a message. */
export const decodeBase64 = changeCommand((text, { host }) => {
	try {
		return transform.decodeBase64(text);
	} catch {
		stay(host, { message: '#utilities_base64_invalid', color: 'danger' });
		return undefined;
	}
});

export const sortLines = changeCommand((text) => transform.sortLines(text, culture()));

export const shuffleLines = changeCommand(transform.shuffleLines);
