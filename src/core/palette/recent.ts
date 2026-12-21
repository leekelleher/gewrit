import { recentList } from '../recent/recent-list.ts';

/** Where the commands that were chosen last are kept, in `localStorage`. */
export const RECENT_KEY = 'gewrit:recent-commands';

/** How many commands are kept. */
export const RECENT_LIMIT = 5;

/** The aliases of the commands that were chosen last. */
const recentCommands = recentList(
	RECENT_KEY,
	RECENT_LIMIT,
	(value): value is string => typeof value === 'string' && value !== '',
);

export const readRecent = recentCommands.read;
export const remember = recentCommands.remember;
