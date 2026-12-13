import { GW_SETTINGS_CONTEXT } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';
import { toggleScheme } from './theme.ts';

/** Switch between light and dark. */
const command: GwCommandApi = {
	execute(ctx) {
		toggleScheme(ctx.consume(GW_SETTINGS_CONTEXT));
	},
};

export default command;
