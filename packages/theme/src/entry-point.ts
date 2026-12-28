import { GW_SETTINGS_CONTEXT } from '@gewrit/core';
import type { GwEntryPointApi } from '@gewrit/core';
import { applyScheme, SCHEME_KEY } from './theme.ts';

/** Apply the scheme to the page when the app starts, and again whenever the setting changes. */
const entryPoint: GwEntryPointApi = {
	onInit(ctx) {
		return ctx.consume(GW_SETTINGS_CONTEXT).observe(SCHEME_KEY).subscribe(applyScheme);
	},
};

export default entryPoint;
