import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwCommandApi, GwCommandContext, GwPaletteRow } from '../extension-registry/manifest-types.ts';
import { GW_MODAL_MANAGER_CONTEXT } from '../app/modal-manager.ts';
import { GwModalToken, openModal } from '../modal/open-modal.ts';
import type { GwCommandPaletteElement } from './palette.element.ts';

/**
 * The command palette. The data is the text it starts with: the prefix of the mode (`>` for commands).
 * Resolves to the row the user chose. It sits near the top, and a click outside it closes it.
 */
const PALETTE_MODAL = new GwModalToken<{ query: string }, GwPaletteRow>('Gw.Modal.Palette', {
	layout: 'top',
	lightDismiss: true,
});

/**
 * Open the palette in the mode that starts with `prefix` (`>` is the commands, an empty text the sources without a
 * prefix), and run the row the user chooses. The palette is already open: the same mode closes it, and another mode
 * switches to that one. The focus goes to the editor afterwards, whether the user chose a row or not: a closed dialog
 * does not give the focus back.
 */
export async function openPalette(ctx: GwCommandContext, prefix: string): Promise<void> {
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
	// The palette is gone when the row runs, so the row runs with the host of the command.
	const row = await openModal(ctx.host, PALETTE_MODAL, { query: prefix });
	await row?.run(ctx);
	ctx.consume(GW_EDITOR_CONTEXT).current.get()?.focus();
}

/** The palette with a `>`: the commands. */
export const openCommands: GwCommandApi = { execute: (ctx) => openPalette(ctx, '>') };
