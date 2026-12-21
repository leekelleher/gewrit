import { createGwContext } from '../context/context.ts';
import type { GwEditorApi, GwEditorContext } from '../editor/editor-context.ts';
import type { GwHostContext } from '../extension-registry/manifest-types.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';
import { GW_ANY_VERSION, GwStorageError } from '../storage/storage.ts';
import type { GwCollection, GwDocumentSummary, GwStorageProviderApi } from '../storage/storage.ts';

/** Which document the editor holds. */
export interface GwDocumentState {
	/** The collection the document is in, or will be saved in. */
	collection?: string;
	/** The id of a saved document. A new document that was not saved yet has none. */
	id?: string;
	/** The version of the saved document, as the storage provider gave it. */
	version?: string;
	/** The text as it was last read or saved. The document is dirty when the editor text differs. */
	baseline: string;
}

/**
 * Knows which document is in the editor, whether it has unsaved changes, and loads and saves it through the
 * `storageProvider` extension with the highest weight. It has no UI: it never asks the user anything.
 * Its methods reject with a `GwStorageError` when the storage fails (or with an `Error` when there is no editor).
 *
 * While the app is connected, it keeps `document.title` current (a `●` marks unsaved changes), and asks the browser
 * to confirm before the page closes with unsaved changes.
 */
export class GwDocumentManager {
	readonly #registry: GwExtensionRegistry;
	readonly #editor: GwEditorContext;
	readonly #apis = new Map<string, Promise<GwStorageProviderApi>>();
	readonly #state = new State<GwDocumentState>({ baseline: '' });
	readonly #dirty = new State(false);
	readonly #term: (key: string) => string;
	readonly #ctx: GwHostContext;
	#stop?: Unsubscribe;

	/** `term` gives the text of a localization term, for the page title. `ctx` is what a storage provider gets. */
	constructor(
		registry: GwExtensionRegistry,
		editor: GwEditorContext,
		term: (key: string) => string,
		ctx: GwHostContext,
	) {
		this.#registry = registry;
		this.#editor = editor;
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

	/** Follow the editor, and keep the page title and the unload guard current. The app calls it when it connects. */
	start(): void {
		if (this.#stop) return;
		const siteTitle = document.title;
		let stopText: Unsubscribe | undefined;

		const recompute = (): void => {
			const editor = this.#editor.current.get();
			this.#dirty.set(editor !== undefined && editor.getText() !== this.#state.get().baseline);
		};
		const updateTitle = (): void => {
			const { id } = this.#state.get();
			const dirty = this.#dirty.get();
			const name = id ?? (dirty ? this.#term('gw_new_document') : undefined);
			const title = `${dirty ? '● ' : ''}${name ? `${name} — ` : ''}${siteTitle}`;
			if (document.title !== title) document.title = title;
		};
		const guard = (event: BeforeUnloadEvent): void => {
			if (this.#dirty.get()) event.preventDefault();
		};

		const stops = [
			this.#state.subscribe(recompute),
			this.#editor.current.subscribe((editor) => {
				stopText?.();
				stopText = editor?.text.subscribe(recompute);
				recompute();
			}),
			this.#state.subscribe(updateTitle),
			this.#dirty.subscribe(updateTitle),
		];
		window.addEventListener('beforeunload', guard);

		this.#stop = () => {
			stopText?.();
			for (const stop of stops) stop();
			window.removeEventListener('beforeunload', guard);
			document.title = siteTitle;
			this.#dirty.set(false);
			this.#stop = undefined;
		};
	}

	stop(): void {
		this.#stop?.();
	}

	/** The collections of the storage provider. */
	async collections(): Promise<GwCollection[]> {
		return (await this.#provider()).collections();
	}

	/** The documents of a collection, newest first. */
	async list(collection: string): Promise<GwDocumentSummary[]> {
		return (await this.#provider()).list(collection);
	}

	/** Read a document and put it in the editor. Nothing changes when the read fails. */
	async open(collection: string, id: string): Promise<void> {
		const stored = await (await this.#provider()).read(collection, id);
		const editor = this.#requireEditor();
		// The baseline first, so that the new text does not look like an edit.
		this.#state.set({ collection, id: stored.id, version: stored.version, baseline: stored.text });
		editor.setText(stored.text);
	}

	/** Start a new document that is not saved yet, with `text` in the editor. The caller says what to do with unsaved changes. */
	newDocument(collection?: string, text = ''): void {
		const editor = this.#requireEditor();
		this.#state.set({ collection, baseline: text });
		editor.setText(text);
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
		const editor = this.#requireEditor();
		const state = this.#state.get();
		const { id: savedId, version } = state;
		// A saved document stays in its collection.
		const collection = savedId === undefined ? (chosen ?? state.collection) : state.collection;
		if (!collection) throw new GwStorageError('invalid', 'There is no collection to save to.');
		const text = editor.getText();
		const provider = await this.#provider();

		if (savedId !== undefined) {
			const saved = await provider.save(collection, savedId, text, force ? GW_ANY_VERSION : version!);
			this.#settle(state, { collection, id: savedId, version: saved.version, baseline: text });
			return;
		}
		if (!id) throw new GwStorageError('invalid', 'A new document needs an id.');
		const created = await provider.create(collection, id, text);
		this.#settle(state, { collection, id, version: created.version, baseline: text });
	}

	/**
	 * Delete the open document, which must be a saved one. It rejects with `conflict` when the document changed on the
	 * server since it was read; `force` deletes it anyway. The editor keeps its text, as a document that is not saved:
	 * the caller says what to put there.
	 */
	async delete({ force = false }: { force?: boolean } = {}): Promise<void> {
		const state = this.#state.get();
		const { collection, id, version } = state;
		if (collection === undefined || id === undefined) {
			throw new GwStorageError('invalid', 'There is no saved document to delete.');
		}
		await (await this.#provider()).delete(collection, id, force ? GW_ANY_VERSION : version!);
		this.#settle(state, { collection, baseline: '' });
	}

	/** The save is done. Note it, unless another document was opened while it ran: then it is no longer the open one. */
	#settle(before: GwDocumentState, after: GwDocumentState): void {
		if (this.#state.get() === before) this.#state.set(after);
	}

	#requireEditor(): GwEditorApi {
		const editor = this.#editor.current.get();
		if (!editor) throw new Error('There is no editor.');
		return editor;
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
