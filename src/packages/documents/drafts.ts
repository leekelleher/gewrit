// Text that is not saved, kept in `localStorage` so that a reload, a crash or a closed tab does not lose it.
// There is one draft per saved document, and one per new text. They are plain text, like the documents of storage-local.

const PREFIX = 'gewrit:draft:';
const DOCUMENT = `${PREFIX}doc:`;
const NEW = `${PREFIX}new:`;

export interface Draft {
	text: string;
	/** When it was written, in milliseconds. */
	time: number;
	/** For a saved document: the version that the text started from. */
	version?: string;
	/** For a new text: the collection that it was started in. */
	collection?: string;
}

export interface ListedDraft {
	key: string;
	/** The saved document that the draft belongs to. A new text has none. */
	ref?: { collection: string; id: string };
	draft: Draft;
}

export const documentKey = (collection: string, id: string): string =>
	`${DOCUMENT}${encodeURIComponent(collection)}/${encodeURIComponent(id)}`;

/** A key for a new text. Not `randomUUID()`: a page over plain HTTP has none. */
export const newKey = (): string =>
	NEW + Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export function readDraft(key: string): Draft | undefined {
	try {
		const draft = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Draft> | null;
		if (typeof draft?.text === 'string' && typeof draft.time === 'number') return draft as Draft;
	} catch {
		// Damaged, or the storage is blocked: there is no draft.
	}
	return undefined;
}

/** False when the storage refuses, such as when it is full. */
export function writeDraft(key: string, draft: Draft): boolean {
	try {
		localStorage.setItem(key, JSON.stringify(draft));
		return true;
	} catch (error) {
		console.warn('Could not keep a draft of the text.', error);
		return false;
	}
}

export function removeDraft(key: string): void {
	localStorage.removeItem(key);
}

function refOf(key: string): ListedDraft['ref'] {
	const [collection, id, rest] = key.slice(DOCUMENT.length).split('/');
	if (!collection || !id || rest !== undefined) return undefined;
	try {
		return { collection: decodeURIComponent(collection), id: decodeURIComponent(id) };
	} catch {
		return undefined;
	}
}

/** Every draft, the one that changed last first. */
export function listDrafts(): ListedDraft[] {
	return Object.keys(localStorage)
		.flatMap((key): ListedDraft[] => {
			const ref = key.startsWith(DOCUMENT) ? refOf(key) : undefined;
			if (!ref && !key.startsWith(NEW)) return [];
			const draft = readDraft(key);
			return draft ? [{ key, ...(ref ? { ref } : {}), draft }] : [];
		})
		.sort((a, b) => b.draft.time - a.draft.time);
}
