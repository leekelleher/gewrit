import { togglePanel } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';

/** Open the menu, or close it when it is open. */
const command: GwCommandApi = {
	execute: (ctx) => togglePanel(ctx.host, 'Gw.Panel.Menu'),
};

export default command;
