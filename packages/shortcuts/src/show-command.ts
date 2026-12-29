import { GwModalToken, isModalOpen, openModal } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';

const SHORTCUTS_MODAL = new GwModalToken('Gw.Modal.Shortcuts', { lightDismiss: true });

/** Show the keyboard shortcuts. A closed dialog does not give the focus back, so the command does. */
const command: GwCommandApi = {
	async execute({ host }) {
		if (isModalOpen(host, SHORTCUTS_MODAL.alias)) return;
		await openModal(host, SHORTCUTS_MODAL);
		host.focus();
	},
};

export default command;
