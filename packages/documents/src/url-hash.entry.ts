import type { GwEntryPointApi, Unsubscribe } from '@gewrit/core';
import { report, sayRestored, startNewDocument } from './actions.ts';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import type { GwDocumentState } from '@gewrit/documents';

/** Where the hash of the URL points. No hash means a new document. */
type HashTarget = { kind: 'new' } | { kind: 'open'; collection: string; id: string } | { kind: 'invalid' };

/** Read `#collection/id`. */
export function parseHash(hash: string): HashTarget {
	if (hash === '' || hash === '#') return { kind: 'new' };
	const parts = hash.slice(1).split('/');
	if (parts.length !== 2 || !parts[0] || !parts[1]) return { kind: 'invalid' };
	try {
		return { kind: 'open', collection: decodeURIComponent(parts[0]), id: decodeURIComponent(parts[1]) };
	} catch {
		// A percent sign that is not part of an escape.
		return { kind: 'invalid' };
	}
}

/** The hash of a document that was saved or opened. A new document has none. */
export function hashOf({ collection, id }: GwDocumentState): string {
	return collection !== undefined && id !== undefined
		? `#${encodeURIComponent(collection)}/${encodeURIComponent(id)}`
		: '';
}

/** Does the hash name the document that is open? */
function matches(target: HashTarget, { collection, id }: GwDocumentState): boolean {
	if (target.kind === 'new') return id === undefined;
	return target.kind === 'open' && target.collection === collection && target.id === id;
}

const urlOf = (state: GwDocumentState): string => `${location.pathname}${location.search}${hashOf(state)}`;

/**
 * Keeps the hash of the URL and the open document the same. A document that is opened or first saved adds a history
 * entry, so Back and Forward switch documents. A link or a reload with a hash opens that document. Without one, the
 * new text that was not saved comes back. Unsaved changes are kept as drafts, so nothing is asked.
 */
const entry: GwEntryPointApi = {
	onInit({ consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		const stops: Unsubscribe[] = [];
		let stopped = false;

		const restore = (): void => history.replaceState(null, '', urlOf(documents.state.get()));

		// A change of the hash, by Back, Forward, a link or the address bar.
		const follow = async (): Promise<void> => {
			const view = documents.view.get();
			const target = parseHash(location.hash);
			if (!view) return;
			// Back to the open document: another one that is still being read must not take its place.
			if (matches(target, documents.state.get())) return documents.cancelOpen();
			// A message and a question need an element inside the app. The view has one.
			const host = view.element;
			if (target.kind === 'invalid') return restore();
			try {
				if (target.kind === 'open') {
					if (await documents.open(target.collection, target.id)) sayRestored(host);
				} else if (documents.resume()) sayRestored(host);
				else startNewDocument(documents);
			} catch (error) {
				report(host, error);
				restore();
			}
		};

		// The first document waits for a view: there is nowhere to show the text before.
		const start = async (): Promise<void> => {
			if (!documents.view.get()) {
				await new Promise<void>((resolve) => {
					// The first change is to a view: there is none yet.
					const stop = documents.view.subscribe(
						() => {
							stop();
							resolve();
						},
						{ immediate: false },
					);
					stops.push(stop);
				});
			}
			const target = parseHash(location.hash);
			try {
				const restored =
					target.kind === 'open' ? await documents.open(target.collection, target.id) : documents.resume();
				if (restored) sayRestored(documents.view.get()!.element);
			} catch (error) {
				report(documents.view.get()!.element, error);
			}
			if (stopped) return;
			// A hash that did not open, or that makes no sense, must not stay in the URL.
			if (!matches(parseHash(location.hash), documents.state.get())) restore();

			stops.push(
				documents.state.subscribe(
					(state) => {
						if (!matches(parseHash(location.hash), state)) history.pushState(null, '', urlOf(state));
					},
					{ immediate: false },
				),
			);
			const onHashChange = (): void => void follow();
			window.addEventListener('hashchange', onHashChange);
			stops.push(() => window.removeEventListener('hashchange', onHashChange));
		};
		void start();

		return () => {
			stopped = true;
			for (const stop of stops) stop();
		};
	},
};

export default entry;
