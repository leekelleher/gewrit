import { GW_EDITOR_CONTEXT, GW_SETTINGS_CONTEXT, select } from '@gewrit/core';
import type { GwCommandApi, GwCommandContext } from '@gewrit/core';
import { formatDateTime } from './format.ts';

/** A command that puts text at the caret of the active editor. It is enabled while there is an editor. */
function insertCommand(text: (ctx: GwCommandContext) => string): GwCommandApi {
	return {
		execute(ctx) {
			ctx.consume(GW_EDITOR_CONTEXT).current.get()?.replaceSelection(text(ctx));
		},
		isEnabled({ consume }) {
			return select(consume(GW_EDITOR_CONTEXT).current, (editor) => editor !== undefined);
		},
	};
}

/** The date and time now, written as the setting `utilities.dateFormat` says. */
export const insertDateTime = insertCommand(({ consume }) =>
	formatDateTime(
		new Date(),
		String(consume(GW_SETTINGS_CONTEXT).get('utilities.dateFormat')),
		document.documentElement.lang || 'en',
	),
);

/** A random UUID (version 4). The browser offers `crypto.randomUUID()` on secure origins only: https and localhost. */
export const insertUuid = insertCommand(() => crypto.randomUUID());
