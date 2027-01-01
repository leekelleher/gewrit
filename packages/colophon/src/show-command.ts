import { GwModalToken, isModalOpen, openModal } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';

const COLOPHON_MODAL = new GwModalToken('Gw.Modal.Colophon', { lightDismiss: true });

/** Show "About Gewrit". A closed dialog does not give the focus back, so the command does. */
const command: GwCommandApi = {
	async execute({ host }) {
		if (isModalOpen(host, COLOPHON_MODAL.alias)) return;
		await openModal(host, COLOPHON_MODAL);
		host.focus();
	},
};

export default command;
