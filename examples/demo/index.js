// The package of the GitHub Pages demo: a welcome text on a first visit, and a button that opens the repository.
// The demo build (`vite build --mode demo`) lists it in `gewrit.config.json`.
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** The name of the package. */
export const name = 'Demo';

const REPOSITORY = 'https://github.com/leekelleher/gewrit';

const WELCOME = `# Welcome to Gewrit

A minimalist, local-first place to write. Everything else is an extension.

Type anywhere, or clear this page and start your own. On a Mac, use Cmd for Ctrl.

## Try these

- Ctrl+Shift+P: every command, in one list
- Ctrl+S: save this text as a document
- Ctrl+O: open a document
- Ctrl+K Ctrl+S: the keyboard shortcuts
- "Toggle dark mode", in the list of commands
- "New movie review", in the same list: a document as a form

## Where your text is kept

In this browser. There is no account and no server. The browser can clear its data, so this demo is not the place for your only copy.

If you host Gewrit yourself, extensions and two small PHP servers can keep your documents and images on your server instead. "View on GitHub" shows how.
`;

/**
 * Is there no text of the visitor anywhere: no link to a document, no draft and no stored document?
 * @param {import('@gewrit/documents').GwDocumentManager} documents
 */
async function isFirstVisit(documents) {
	// A draft is kept in `localStorage` under this prefix. An empty one counts too: the visitor cleared the page.
	if (location.hash || Object.keys(localStorage).some((key) => key.startsWith('gewrit:draft:'))) return false;
	const collections = await documents.collections();
	const lists = await Promise.all(collections.map((collection) => documents.list(collection.id)));
	return lists.every((list) => list.length === 0);
}

/** @type {import('@gewrit/core').GwAnyManifest[]} */
export const extensions = [
	{
		type: 'entryPoint',
		alias: 'Demo.EntryPoint.Welcome',
		name: 'Welcome text',
		api: async () => ({
			default: {
				onInit: ({ consume }) => {
					const documents = consume(GW_DOCUMENT_CONTEXT);
					const welcome = async () => {
						// A new document is not an unsaved change, so the text is kept only once the visitor edits it.
						if (!(await isFirstVisit(documents))) return;
						// The visitor may have typed while the storage was read.
						if (documents.text.get() === '') documents.newDocument(undefined, WELCOME);
					};
					// There is nowhere to show the text before there is a view.
					const stop = documents.view.subscribe((view) => {
						if (view) queueMicrotask(() => (stop(), void welcome()));
					});
					return stop;
				},
			},
		}),
	},
	{
		type: 'command',
		alias: 'Demo.Command.Repository',
		name: 'View on GitHub',
		meta: { label: 'View on GitHub', icon: 'demoRepository' },
		api: async () => ({
			default: {
				execute: () => {
					window.open(REPOSITORY, '_blank', 'noopener');
				},
			},
		}),
	},
	{
		type: 'toolbarItem',
		alias: 'Demo.ToolbarItem.Repository',
		name: 'View on GitHub',
		// After the buttons of the built-in packages.
		weight: -100,
		meta: { command: 'Demo.Command.Repository' },
	},
	{
		type: 'icons',
		alias: 'Demo.Icons',
		name: 'Demo icons',
		icons: async () => ({
			default: {
				// The "github" brand icon of Font Awesome Free 7.3.1 (https://fontawesome.com), CC BY 4.0,
				// copyright 2026 Fonticons, Inc. The path is unchanged. The GitHub mark is a trademark of GitHub.
				demoRepository:
					'<svg viewBox="0 0 512 512"><path d="M216.5 362.5c-66-8-112.5-55.5-112.5-117 0-25 9-52 24-70-6.5-16.5-5.5-51.5 2-66 20-2.5 47 8 63 22.5 19-6 39-9 63.5-9s44.5 3 62.5 8.5c15.5-14 43-24.5 63-22 7 13.5 8 48.5 1.5 65.5 16 19 24.5 44.5 24.5 70.5 0 61.5-46.5 108-113.5 116.5 17 11 28.5 35 28.5 62.5l0 52C323 491.5 335.5 500 350.5 494 441 459.5 512 369 512 257 512 115.5 397 0 255.5 0S0 115.5 0 257c0 111 70.5 203 165.5 237.5 13.5 5 26.5-4 26.5-17.5l0-40c-7 3-16 5-24 5-33 0-52.5-18-66.5-51.5-5.5-13.5-11.5-21.5-23-23-6-.5-8-3-8-6 0-6 10-10.5 20-10.5 14.5 0 27 9 40 27.5 10 14.5 20.5 21 33 21s20.5-4.5 32-16c8.5-8.5 15-16 21-21z"/></svg>',
			},
		}),
	},
];
