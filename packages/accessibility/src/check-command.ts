import { togglePanel } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';

/** Open the accessibility check beside the text, or close it. */
const command: GwCommandApi = { execute: ({ host }) => togglePanel(host, 'Gw.Panel.Accessibility') };

export default command;
