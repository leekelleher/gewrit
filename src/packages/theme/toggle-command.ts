import type { GwCommandApi } from '@gewrit/core';
import { toggleScheme } from './theme.ts';

/** Switch between light and dark. */
const command: GwCommandApi = {
	execute() {
		toggleScheme();
	},
};

export default command;
