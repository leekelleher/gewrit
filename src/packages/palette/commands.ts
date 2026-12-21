import { GW_EDITOR_CONTEXT, GW_MODAL_MANAGER_CONTEXT, openModal } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';
import type { GwCommandPaletteElement } from './palette.element.ts';
import { PALETTE_MODAL } from './tokens.ts';

/**
 * Open the palette in the mode that starts with `prefix`, and run the row the user chooses. The palette is already
 * open: the same mode closes it, and another mode switches to that one. The focus goes to the editor afterwards,
 * whether the user chose a row or not: a closed dialog does not give the focus back.
 */
function openPalette(prefix: string): GwCommandApi {
	return {
		async execute(ctx) {
			const open = ctx
				.consume(GW_MODAL_MANAGER_CONTEXT)
				.entries.get()
				.find((entry) => entry.element.localName === 'gw-command-palette');
			if (open) {
				const palette = open.element as GwCommandPaletteElement;
				if (palette.mode === prefix) open.close();
				else palette.query = prefix;
				return;
			}
			// The palette is gone when the row runs, so the row runs with the host of this command.
			const row = await openModal(ctx.host, PALETTE_MODAL, { query: prefix });
			await row?.run(ctx);
			ctx.consume(GW_EDITOR_CONTEXT).current.get()?.focus();
		},
	};
}

/** The palette with a `>`: the commands. */
export const openCommands = openPalette('>');

/** The palette without a prefix: the documents. */
export const openDocuments = openPalette('');
