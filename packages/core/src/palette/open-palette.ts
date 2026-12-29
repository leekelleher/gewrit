import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwCommandApi, GwHostArgs, GwPaletteRow } from '../extension-registry/manifest-types.ts';
import { findModal, GwModalToken, openModal } from '../modal/open-modal.ts';
import { GW_PANEL_MANAGER_CONTEXT } from '../panel/panel-manager.ts';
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
 * switches to that one. The focus goes to the text input (or else back to the element that had it) afterwards, whether the user chose a row or
 * not: a closed dialog does not give the focus back.
 */
export async function openPalette(ctx: GwHostArgs, prefix: string): Promise<void> {
	const open = findModal(ctx.host, PALETTE_MODAL.alias);
	if (open) {
		const palette = open.element as GwCommandPaletteElement;
		if (palette.mode === prefix) open.close();
		else palette.query = prefix;
		return;
	}
	const focused = focusedElement();
	// The palette is gone when the row runs, so the row runs with the host of the command.
	const row = await openModal(ctx.host, PALETTE_MODAL, { query: prefix });
	const panels = ctx.consume(GW_PANEL_MANAGER_CONTEXT).current;
	const panel = panels.get();
	await row?.run(ctx);
	// A panel that the row opened takes the focus.
	if (panels.get() && panels.get() !== panel) return;
	// Without a text input, such as in a date field, it goes back to where the focus was.
	(ctx.consume(GW_TEXT_INPUT_CONTEXT).current.get() ?? (focused?.isConnected ? focused : ctx.host)).focus();
}

/** The element that has the focus, through shadow roots. */
function focusedElement(): HTMLElement | null {
	let element = document.activeElement;
	while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
	return element as HTMLElement | null;
}

/** The palette with a `>`: the commands. */
export const openCommands: GwCommandApi = { execute: (ctx) => openPalette(ctx, '>') };
