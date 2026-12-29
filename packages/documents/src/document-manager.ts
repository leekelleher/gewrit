import { createGwContext, GW_TEXT_INPUT_CONTEXT, GW_EXTENSION_REGISTRY_CONTEXT, State } from '@gewrit/core';
import type { GwTextInputContext, GwExtensionRegistry, GwHostArgs, Observable, Unsubscribe } from '@gewrit/core';
import { documentKey, listDrafts, newKey, readDraft, removeDraft, writeDraft } from './drafts.ts';
import { GW_ANY_VERSION, GwStorageError } from './storage.ts';
import { tabChannel } from './tabs.ts';
import { textInputView } from './view.ts';
import type { GwDocumentView } from './view.ts';
import type { TabMessage } from './tabs.ts';
import type { GwCollection, GwDocumentSummary, GwStorageProviderApi } from './storage.ts';

/** How long after a change the draft is written, in milliseconds. */
const DRAFT_DELAY = 300;

/** Where a tab keeps the key of its own new text, for a reload. */
const TAB_KEY = 'gewrit:draft';

/** Which document the editor holds. */
export interface GwDocumentState {
	/** The collection the document is in, or will be saved in. */
	collection?: string;
	/** The id of a saved document. A new document that was not saved yet has none. */
	id?: string;
	/** The version of the saved document, as the storage provider gave it. */
	version?: string;
	/** The text as it was last read or saved. The document is dirty when the text differs. */
	baseline: string;
}

/**
 * Knows which document is open, holds its text, knows whether it has unsaved changes, and loads and saves it through
 * the `storageProvider` extension with the highest weight. It has no UI: it never asks the user anything.
 * Its methods reject with a `GwStorageError` when the storage fails (or with an `Error` when there is no view).
 *
 * The text is shown by a view: the one that was attached last, or else the active editor.
 *
 * While the app is connected, it keeps `document.title` current (a `●` marks unsaved changes), and keeps a draft of
 * them (see `drafts.ts`). The browser is asked to confirm before the page closes only when a draft could not be written.
 */
export class GwDocumentManager {
	readonly #registry: GwExtensionRegistry;
	readonly #editor: GwTextInputContext;
	readonly #apis = new Map<string, Promise<GwStorageProviderApi>>();
	readonly #state = new State<GwDocumentState>({ baseline: '' });
	readonly #dirty = new State(false);
	readonly #text = new State('');
	readonly #view = new State<GwDocumentView | undefined>(undefined);
	readonly #loaded = new State(0);
	/** The view that a workspace attached. Without one, the active editor is the view. */
	#attached?: GwDocumentView;
	/** Stops following the editor that is the view. */
	#unbind?: Unsubscribe;
	readonly #term: (key: string) => string;
	readonly #ctx: GwHostArgs;
	#stop?: Unsubscribe;
	/** The key of the draft of the new text that the editor holds, or held last. */
	#newKey = newKey();
	/** Was the text changed here since the draft was last written? Only then is the draft ours to write or remove. */
	#touched = false;
	#timer?: ReturnType<typeof setTimeout>;
	#unwritten = false;
	/** Was the text typed here since it was last loaded, saved or taken from another tab? Then it is the newer one. */
	#edited = false;
	/** Counts what was chosen, so that a slow read does not replace a newer choice. */
	#request = 0;
	#channel?: BroadcastChannel;
	readonly #onDeletedElsewhere: (view: GwDocumentView) => void;

	/**
	 * `ctx` gives the registry and the editor, and it is what a storage provider gets. `term` gives the text of a
	 * localization term, for the page title. `onDeletedElsewhere` is called when another tab deleted the open document.
	 */
	constructor(ctx: GwHostArgs, term: (key: string) => string, onDeletedElsewhere: (view: GwDocumentView) => void) {
		this.#onDeletedElsewhere = onDeletedElsewhere;
		this.#registry = ctx.consume(GW_EXTENSION_REGISTRY_CONTEXT);
		this.#editor = ctx.consume(GW_TEXT_INPUT_CONTEXT);
		this.#term = term;
		this.#ctx = ctx;
	}

	/** The document that is open. */
	get state(): Observable<GwDocumentState> {
		return this.#state;
	}

	/** Are there changes that were not saved? Only up to date while the manager is started. */
	get dirty(): Observable<boolean> {
		return this.#dirty;
	}

	/** The text of the document. */
	get text(): Observable<string> {
		return this.#text;
	}

	/** What shows the text. `undefined` while nothing does. */
	get view(): Observable<GwDocumentView | undefined> {
		return this.#view;
	}

	/** Changes each time another text is put in place: by `open()`, `newDocument()` or `resume()`, and not by a save. */
	get loaded(): Observable<number> {
		return this.#loaded;
	}

	/** The user changed the text in the view. */
	edit(text: string): void {
		if (text === this.#text.get()) return;
		this.#text.set(text);
		this.#touched = true;
		this.#edited = true;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.#flush(), DRAFT_DELAY);
	}

	/** Show the text in `view`, until the returned function is called or another view is attached. */
	attach(view: GwDocumentView): () => void {
		this.#attached = view;
		view.setText(this.#text.get());
		this.#connect();
		return () => {
			if (this.#attached !== view) return;
			this.#attached = undefined;
			this.#connect();
		};
	}

	/** Follow the editor, and keep the page title, the drafts and the unload guard current. The context factory calls it. */
	start(): void {
		if (this.#stop) return;
		const siteTitle = document.title;

		const recompute = (): void => {
			this.#dirty.set(this.#view.get() !== undefined && this.#text.get() !== this.#state.get().baseline);
		};
		const updateTitle = (): void => {
			const { id } = this.#state.get();
			const dirty = this.#dirty.get();
			const name = id ?? (dirty ? this.#term('doc_new') : undefined);
			const title = `${dirty ? '● ' : ''}${name ? `${name} — ` : ''}${siteTitle}`;
			if (document.title !== title) document.title = title;
		};
		const flush = (): void => this.#flush();
		const guard = (event: BeforeUnloadEvent): void => {
			this.#flush();
			if (this.#unwritten && this.#dirty.get()) event.preventDefault();
		};

		const stops = [
			this.#state.subscribe(recompute),
			this.#text.subscribe(recompute),
			this.#view.subscribe(recompute),
			this.#editor.current.subscribe(() => this.#connect()),
			this.#state.subscribe(updateTitle),
			this.#dirty.subscribe(updateTitle),
		];
		window.addEventListener('beforeunload', guard);
		window.addEventListener('pagehide', flush);
		this.#channel = new BroadcastChannel(tabChannel());
		this.#channel.addEventListener('message', (event) => this.#receive(event.data as TabMessage));

		this.#stop = () => {
			this.#flush();
			this.#channel?.close();
			this.#channel = undefined;
			this.#unbind?.();
			this.#unbind = undefined;
			for (const stop of stops) stop();
			window.removeEventListener('beforeunload', guard);
			window.removeEventListener('pagehide', flush);
			document.title = siteTitle;
			this.#dirty.set(false);
			this.#stop = undefined;
		};
	}

	stop(): void {
		this.#stop?.();
	}

	/** Names the text that is open. It changes when another one takes its place, or when a new one is first saved. */
	get key(): string {
		const { collection, id } = this.#state.get();
		return id === undefined ? this.#newKey : documentKey(collection!, id);
	}

	/** The collections of the storage provider. */
	async collections(): Promise<GwCollection[]> {
		return (await this.#provider()).collections();
	}

	/** The documents of a collection, newest first. */
	async list(collection: string): Promise<GwDocumentSummary[]> {
		return (await this.#provider()).list(collection);
	}

	/** Make the attached view, or else the active editor, show the text. */
	#connect(): void {
		this.#unbind?.();
		this.#unbind = undefined;
		if (this.#attached) return this.#view.set(this.#attached);
		const editor = this.#editor.current.get();
		if (!editor) return this.#view.set(undefined);
		// What was typed in the engine before it was followed is the text, and is not saved either.
		if (this.#text.get() === '') this.edit(editor.getText());
		else if (editor.getText() !== this.#text.get()) editor.setText(this.#text.get());
		this.#unbind = editor.text.subscribe((text) => this.edit(text), { immediate: false });
		this.#view.set(textInputView(editor));
	}

	/**
	 * Read a document and put it in the editor, with its draft on top. Nothing changes when the read fails. A document
	 * that is gone but has a draft opens as a new text. Resolves to true when a draft was restored. It does nothing when
	 * something else was chosen while it read, and rejects when the draft of the open text cannot be written.
	 */
	async open(collection: string, id: string): Promise<boolean> {
		const key = documentKey(collection, id);
		const request = ++this.#request;
		let stored;
		try {
			stored = await (await this.#provider()).read(collection, id);
		} catch (error) {
			if (request !== this.#request) return false;
			this.#keep();
			const orphan = readDraft(key);
			if (!orphan || !(error instanceof GwStorageError && error.kind === 'not-found')) throw error;
			this.#newKey = newKey();
			this.#load({ collection, baseline: '' }, orphan.text);
			// The old draft is the only copy until the new one is written.
			if (this.#store()) removeDraft(key);
			return true;
		}
		if (request !== this.#request) return false;
		// What was typed up to now belongs to the document that is open, which can be this one.
		this.#keep();
		let draft = readDraft(key);
		if (draft?.text === stored.text) {
			removeDraft(key);
			draft = undefined;
		}
		// The version of the draft, so that a save finds what changed since.
		const version = draft?.version ?? stored.version;
		this.#load({ collection, id: stored.id, version, baseline: stored.text }, draft?.text ?? stored.text);
		return draft !== undefined;
	}

	/** Keep what is open: an `open()` that is still reading does nothing. */
	cancelOpen(): void {
		this.#request++;
	}

	/** Start a new document that is not saved yet, with `text` in the editor. */
	newDocument(collection?: string, text = ''): void {
		this.#requireView();
		this.#keep();
		this.#request++;
		this.#newKey = newKey();
		sessionStorage.setItem(TAB_KEY, this.#newKey);
		this.#load({ collection, baseline: text }, text);
	}

	/**
	 * Put a new text that was not saved back in the editor: the one with `key`, else the one of this tab, else (in a
	 * tab that had none) the one that changed last. A text that was typed already stays. Resolves to true when it did.
	 */
	resume(key?: string): boolean {
		this.#requireView();
		if (key === this.key) return false;
		const own = key ?? sessionStorage.getItem(TAB_KEY) ?? listDrafts().find((draft) => !draft.ref)?.key;
		const draft = own === undefined ? undefined : readDraft(own);
		if (!draft) return false;
		// A new text that is being typed is not replaced.
		if (key === undefined && this.#state.get().id === undefined && this.#text.get() !== '') return false;
		this.#keep();
		this.#request++;
		this.#newKey = own!;
		sessionStorage.setItem(TAB_KEY, own!);
		this.#load({ collection: draft.collection, baseline: '' }, draft.text);
		return true;
	}

	/**
	 * Go back to the saved text, or to an empty new one, and drop the draft. A saved document is read again first,
	 * because the storage may hold a newer text: when that fails, nothing changes. It does nothing when something else
	 * was chosen while it read.
	 */
	async discard(): Promise<void> {
		this.#requireView();
		const { collection, id, baseline } = this.#state.get();
		const key = this.key;
		if (id === undefined) {
			this.#show(baseline);
			this.#store();
			this.#edited = false;
			this.#post({ type: 'discarded', key });
			return;
		}
		const request = ++this.#request;
		const stored = await (await this.#provider()).read(collection!, id);
		if (request !== this.#request || key !== this.key) return;
		removeDraft(key);
		this.#post({ type: 'discarded', key });
		this.#load({ collection, id: stored.id, version: stored.version, baseline: stored.text }, stored.text);
	}

	/**
	 * Save the text of the editor. A document that was saved before is replaced, and rejects with `conflict` when it
	 * changed on the server since it was read; `force` overwrites it anyway. A new document needs an `id`, and a
	 * `collection` unless it already has one.
	 */
	async save({
		id,
		collection: chosen,
		force = false,
	}: { id?: string; collection?: string; force?: boolean } = {}): Promise<void> {
		this.#requireView();
		const state = this.#state.get();
		const { id: savedId, version } = state;
		// A saved document stays in its collection.
		const collection = savedId === undefined ? (chosen ?? state.collection) : state.collection;
		if (!collection) throw new GwStorageError('invalid', 'There is no collection to save to.');
		const text = this.#text.get();
		const provider = await this.#provider();

		if (savedId !== undefined) {
			const saved = await provider.save(collection, savedId, text, force ? GW_ANY_VERSION : version!);
			const after = { collection, id: savedId, version: saved.version, baseline: text };
			this.#saved(state, after, documentKey(collection, savedId));
			return;
		}
		if (!id) throw new GwStorageError('invalid', 'A new document needs an id.');
		const draft = this.#newKey;
		const created = await provider.create(collection, id, text);
		this.#saved(state, { collection, id, version: created.version, baseline: text }, draft);
	}

	/**
	 * Delete the open document, which must be a saved one. It rejects with `conflict` when the document changed on the
	 * server since it was read; `force` deletes it anyway. The editor then holds an empty new document.
	 */
	async delete({ force = false }: { force?: boolean } = {}): Promise<void> {
		const state = this.#state.get();
		const { collection, id, version } = state;
		if (collection === undefined || id === undefined) {
			throw new GwStorageError('invalid', 'There is no saved document to delete.');
		}
		await (await this.#provider()).delete(collection, id, force ? GW_ANY_VERSION : version!);
		removeDraft(documentKey(collection, id));
		this.#post({ type: 'deleted', key: documentKey(collection, id) });
		if (this.#state.get() !== state) return;
		// What was typed goes with the document.
		this.#touched = false;
		this.#unwritten = false;
		this.newDocument(collection);
	}

	/**
	 * The save is done. Note it, unless another document was opened while it ran: then it is no longer the open one.
	 * `draft` is the key that the saved text was kept under.
	 */
	#saved(before: GwDocumentState, after: GwDocumentState, draft: string): void {
		const { baseline: text, version, collection, id } = after as Required<GwDocumentState>;
		this.#post({ type: 'saved', key: draft, text, version, collection, id });
		if (this.#state.get() !== before) {
			if (readDraft(draft)?.text === after.baseline) removeDraft(draft);
			return;
		}
		removeDraft(draft);
		this.#state.set(after);
		// What was typed while the save ran stays, on the new version.
		if (this.#text.get() !== after.baseline) this.#store();
		else this.#settled();
	}

	/** Put a document in the view. Loading is not a change, so no draft is written for it. */
	#load(state: GwDocumentState, text: string): void {
		this.#requireView();
		// The state first, so that the new text is compared with the right baseline.
		this.#state.set(state);
		this.#show(text);
		this.#settled();
		this.#loaded.set(this.#loaded.get() + 1);
	}

	/** Set the text, and show it. The text first: the view reports it back, and that is not an edit. */
	#show(text: string, options?: { keep: boolean }): void {
		this.#text.set(text);
		const view = this.#view.get();
		if (options) view?.setText(text, options);
		else view?.setText(text);
	}

	/** The text is not ours to write. */
	#settled(): void {
		clearTimeout(this.#timer);
		this.#touched = false;
		this.#edited = false;
		this.#unwritten = false;
	}

	/** Make sure that the open text is kept before another one takes its place. */
	#keep(): void {
		this.#flush();
		if (!this.#unwritten || this.#store()) return;
		throw new GwStorageError('failed', 'No draft of this text can be kept. Save it, or discard the changes, first.');
	}

	#post(message: TabMessage): void {
		this.#channel?.postMessage(message);
	}

	/** Another tab did something. When it was with the text that is open here, this tab does the same. */
	#receive(message: TabMessage): void {
		if (message.key !== this.key) return;
		const state = this.#state.get();
		if (message.type === 'deleted') {
			this.#newKey = newKey();
			this.#state.set({ collection: state.collection, baseline: '' });
			this.#store();
			const view = this.#view.get();
			if (view) this.#onDeletedElsewhere(view);
			return;
		}
		if (message.type === 'saved') {
			const { collection, id, version, text } = message;
			const after = { collection, id, version, baseline: text };
			// What was typed here is newer than what was saved: it stays, on the new version.
			if (this.#edited) {
				removeDraft(message.key);
				this.#state.set(after);
				this.#store();
			} else this.#take(after, text);
			return;
		}
		// Typed on another version: taking it over would hide that from the next save. And what was typed here and is not
		// in the draft yet stays: its own message follows.
		if (message.type === 'changed' && (message.version !== state.version || this.#touched)) return;
		this.#take(state, message.type === 'changed' ? message.text : state.baseline);
	}

	/** Take the text of another tab, with the caret where it was. It is not written or sent again. */
	#take(state: GwDocumentState, text: string): void {
		this.#state.set(state);
		this.#show(text, { keep: true });
		this.#settled();
	}

	#flush(): void {
		if (this.#touched) this.#store();
	}

	/** Make the draft say what the text says: written while the text differs from the saved one, else removed. */
	#store(): boolean {
		clearTimeout(this.#timer);
		this.#touched = false;
		const { collection, id, version, baseline } = this.#state.get();
		const key = this.key;
		const text = this.#text.get();
		this.#post({ type: 'changed', key, text, version });
		if (text === baseline) {
			removeDraft(key);
			this.#unwritten = false;
			return true;
		}
		const of = id === undefined ? { collection } : { version };
		this.#unwritten = !writeDraft(key, { text, time: Date.now(), ...of });
		if (id === undefined && !this.#unwritten) sessionStorage.setItem(TAB_KEY, key);
		return !this.#unwritten;
	}

	#requireView(): void {
		if (!this.#view.get()) throw new Error('There is no editor.');
	}

	/** The API of the provider with the highest weight. Its module loads, and its factory runs, once. */
	#provider(): Promise<GwStorageProviderApi> {
		const manifest = this.#registry.byType('storageProvider').get()[0];
		if (!manifest) return Promise.reject(new GwStorageError('failed', 'There is no storage provider.'));
		let api = this.#apis.get(manifest.alias);
		if (!api) {
			api = manifest
				.api()
				.then((module) => module.default(this.#ctx))
				.catch((cause: unknown) => {
					// Do not remember a failure: the network may be back.
					this.#apis.delete(manifest.alias);
					throw new GwStorageError('failed', `Could not load the storage provider "${manifest.alias}".`, { cause });
				});
			this.#apis.set(manifest.alias, api);
		}
		return api;
	}
}

export const GW_DOCUMENT_CONTEXT = createGwContext<GwDocumentManager>('Gw.Context.Document');
