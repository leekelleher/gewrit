import type { GwDictionary } from './dictionary.ts';

/** The English terms of the core. Packages may override them with a localization of a higher weight. */
export default {
	gw_boot_failed: 'Gewrit could not start. Check gewrit.config.json. The browser console has the details.',
	gw_cancel: 'Cancel',
	gw_chord_pending: (key: string) => `${key} pressed. Waiting for the second key.`,
	gw_close: 'Close',
	gw_confirm: 'Confirm',
	gw_entry_point_failed: 'An extension could not start',
	gw_package_failed: 'A package could not be loaded',
	gw_palette_all: 'All commands',
	gw_palette_commands: 'Command palette',
	gw_palette_count: (count: number) => (count === 1 ? '1 result' : `${count} results`),
	gw_palette_empty: 'No matches.',
	gw_palette_failed: 'Some results could not be loaded.',
	gw_palette_loading: 'Loading…',
	gw_palette_other: 'Other commands',
	gw_palette_placeholder: 'Type to search. Start with > for commands.',
	gw_palette_recent: 'Recently used',
	gw_workspace_empty: 'Nothing to edit: no package adds a workspace.',
} satisfies GwDictionary;
