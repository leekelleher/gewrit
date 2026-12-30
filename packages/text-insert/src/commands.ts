import { textInputCommand, GW_SETTINGS_CONTEXT } from '@gewrit/core';
import type { GwCommandApi, GwHostArgs } from '@gewrit/core';
import { formatDateTime } from './format.ts';
import { generatePassphrase, generatePassword } from './generate.ts';

/** A command that puts text at the caret of the active editor. */
const insertCommand = (write: (ctx: GwHostArgs) => string | Promise<string>): GwCommandApi =>
	textInputCommand(async (editor, ctx) => editor.replaceSelection(await write(ctx)));

/** The language of the page: the culture for dates and for sorting. */
const culture = (): string => document.documentElement.lang || 'en';

const setting = ({ consume }: GwHostArgs, key: string): number => Number(consume(GW_SETTINGS_CONTEXT).get(key));

/** The date and time now, written as the setting `text-insert.dateFormat` says. */
export const insertDateTime = insertCommand(({ consume }) =>
	formatDateTime(new Date(), String(consume(GW_SETTINGS_CONTEXT).get('text-insert.dateFormat')), culture()),
);

/** A random UUID (version 4). The browser offers `crypto.randomUUID()` on secure origins only: https and localhost. */
export const insertUuid = insertCommand(() => crypto.randomUUID());

/** A password of the length of the setting `text-insert.passwordLength`. */
export const insertPassword = insertCommand((ctx) => generatePassword(setting(ctx, 'text-insert.passwordLength')));

/** A passphrase of the number of words of the setting `text-insert.passphraseWords`. The word list loads on first use. */
export const insertPassphrase = insertCommand(async (ctx) =>
	generatePassphrase((await import('./wordlist.ts')).default, setting(ctx, 'text-insert.passphraseWords')),
);
