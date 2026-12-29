// Tabs that hold the same text stay in step. Each message names the draft key of its text (see `drafts.ts`), so a tab
// takes no notice of a text that it does not have open.

/**
 * The name of the channel. It holds the folder of the page: another Gewrit on the same site has documents of its own,
 * which can have the same ids.
 */
export const tabChannel = (): string => `gewrit:documents:${new URL('.', document.baseURI).pathname}`;

export type TabMessage =
	| { type: 'changed'; key: string; text: string; version?: string }
	| { type: 'saved'; key: string; text: string; version: string; collection: string; id: string }
	| { type: 'discarded'; key: string }
	| { type: 'deleted'; key: string };
