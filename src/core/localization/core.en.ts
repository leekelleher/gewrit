import type { GwDictionary } from './dictionary.ts';

/** The English terms of the core. Packages may override them with a localization of a higher weight. */
export default {
	gw_cancel: 'Cancel',
	gw_close: 'Close',
	gw_confirm: 'Confirm',
} satisfies GwDictionary;
