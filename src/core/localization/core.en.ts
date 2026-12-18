import type { GwDictionary } from './dictionary.ts';

/** The English terms of the core. Packages may override them with a localization of a higher weight. */
export default {
	gw_cancel: 'Cancel',
	gw_chord_pending: (key: string) => `${key} pressed. Waiting for the second key.`,
	gw_close: 'Close',
	gw_confirm: 'Confirm',
	gw_entry_point_failed: 'An extension could not start',
	gw_new_document: 'New document',
} satisfies GwDictionary;
