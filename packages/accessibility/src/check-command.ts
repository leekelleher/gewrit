import { GwModalToken, isModalOpen, openModal, textInputCommand } from '@gewrit/core';
import { checkText } from './checks.ts';
import type { Finding } from './checks.ts';

const ACCESSIBILITY_MODAL = new GwModalToken<{ findings: Finding[] }, Finding>('Gw.Modal.Accessibility', {
	lightDismiss: true,
});

/** Check the focused text, and select what the user picks. A closed dialog does not give the focus back. */
export default textInputCommand(async (input, { host }) => {
	if (isModalOpen(host, ACCESSIBILITY_MODAL.alias)) return;
	const chosen = await openModal(host, ACCESSIBILITY_MODAL, { findings: checkText(input.getText()) });
	// Before the focus, which then shows the selection.
	if (chosen) input.setSelection(chosen.from, chosen.to);
	input.focus();
});
