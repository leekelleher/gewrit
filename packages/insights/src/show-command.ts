import { GwModalToken, isModalOpen, openModal } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';

const INSIGHTS_MODAL = new GwModalToken('Gw.Modal.Insights', { lightDismiss: true });

/** Show the enabled extensions. A closed dialog does not give the focus back, so the command does. */
const command: GwCommandApi = {
	async execute({ host }) {
		if (isModalOpen(host, INSIGHTS_MODAL.alias)) return;
		await openModal(host, INSIGHTS_MODAL);
		host.focus();
	},
};

export default command;
