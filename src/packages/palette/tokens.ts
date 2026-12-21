import { GwModalToken } from '@gewrit/core';
import type { GwPaletteRow } from '@gewrit/core';

/**
 * The command palette. The data is the text it starts with: the prefix of the mode (`>` for commands).
 * Resolves to the row the user chose. It sits near the top, and a click outside it closes it.
 */
export const PALETTE_MODAL = new GwModalToken<{ query: string }, GwPaletteRow>('Gw.Modal.Palette', {
	layout: 'top',
	lightDismiss: true,
});
