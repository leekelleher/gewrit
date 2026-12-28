import { consumeOnce, GW_SETTINGS_CONTEXT, GwAppElement, GwExtensionRegistry, GwSettingsManager } from '@gewrit/core';
import type { GwAnyManifest, GwHostArgs, GwManifest, GwSettingValue } from '@gewrit/core';
import { documents } from './documents.ts';
import { GW_ANY_VERSION, GW_DOCUMENT_CONTEXT, GwStorageError, isDocumentId } from '@gewrit/documents';
import type { GwDocumentSummary } from '@gewrit/documents';

/** Wait for pending microtasks and a frame, for example after a lazy element loader. */
export function settle(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

/** Mount a real `<gw-app>` with some extensions, and wait until its lazy elements have rendered. */
export async function mountApp(...extensions: GwManifest[]): Promise<GwAppElement> {
	const app = new GwAppElement();
	document.body.append(app);
	app.registry.registerMany(extensions);
	await app.startContexts();
	await app.updateComplete;
	await settle();
	return app;
}

/**
 * The context that an entry point or a provider factory gets, with the settings of `extensions`.
 * `site` holds the values of the site. The values of the user are kept in memory only.
 */
export function settingsContext(
	extensions: GwManifest[],
	site: Record<string, GwSettingValue> = {},
): GwHostArgs & { settings: GwSettingsManager } {
	const registry = new GwExtensionRegistry();
	registry.registerMany(extensions);
	const settings = new GwSettingsManager(registry, { getItem: () => null, setItem: () => {} });
	settings.configure(site);
	return {
		settings,
		host: document.createElement('div'),
		consume: (context) => {
			if (context !== GW_SETTINGS_CONTEXT) throw new Error('Only the settings are provided here.');
			return settings as never;
		},
	};
}

/** The container of the workspace in a mounted app: it stays when the workspace changes, and it reaches the contexts. */
export const appHost = (app: GwAppElement) => app.renderRoot.querySelector<HTMLElement>('#host')!;

/** The document manager of an app that has the documents package. */
export const documentsOf = (app: GwAppElement) => consumeOnce(appHost(app), GW_DOCUMENT_CONTEXT);

/** Find the first element that matches `selector`, looking through shadow roots. */
export function deepQuery<T extends Element = Element>(root: ParentNode, selector: string): T | null {
	const found = root.querySelector<T>(selector);
	if (found) return found;
	for (const element of root.querySelectorAll('*')) {
		const inner = element.shadowRoot && deepQuery<T>(element.shadowRoot, selector);
		if (inner) return inner;
	}
	return null;
}

/** The message of the error that a failing fake storage throws. */
export const FAKE_STORAGE_FAILURE = 'The fake storage failed.';

export interface FakeStorage {
	/** The manifests to register: a `storageProvider`. */
	extensions: GwAnyManifest[];
	/** The documents by collection and id. Tests read and change them. */
	store: Map<string, Map<string, { text: string; version: number }>>;
	/** While true, every call fails with a `failed` error that says `FAKE_STORAGE_FAILURE`. */
	failing: boolean;
	/** Every call waits this many milliseconds first. */
	delay: number;
}

/** An in-memory `storageProvider`, with the documents of `./documents.ts`, for tests of code that uses storage. */
export function fakeStorage(): FakeStorage {
	const store: FakeStorage['store'] = new Map(
		Object.entries(documents).map(([collection, docs]) => [
			collection,
			new Map(Object.entries(docs).map(([id, text]) => [id, { text, version: 1 }])),
		]),
	);
	const fake: FakeStorage = { extensions: [], store, failing: false, delay: 0 };

	/** Every call starts here: it waits, and fails when told to. */
	const enter = async (collection?: string) => {
		if (fake.delay) await new Promise((resolve) => setTimeout(resolve, fake.delay));
		if (fake.failing) throw new GwStorageError('failed', FAKE_STORAGE_FAILURE);
		if (collection !== undefined && !store.has(collection))
			throw new GwStorageError('not-found', 'Collection not found');
		return collection === undefined ? undefined : store.get(collection)!;
	};

	const provider = {
		async collections() {
			await enter();
			return [...store.keys()].map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1) }));
		},
		async list(collection: string) {
			const docs = (await enter(collection))!;
			return [...docs]
				.map(([id, { text }]): GwDocumentSummary => ({ id, title: /^title:[ \t]*(.*)$/m.exec(text)?.[1] ?? '' }))
				.sort((a, b) => b.id.localeCompare(a.id));
		},
		async read(collection: string, id: string) {
			const doc = (await enter(collection))!.get(id);
			if (!doc) throw new GwStorageError('not-found', 'Document not found');
			return { id, text: doc.text, version: String(doc.version) };
		},
		async create(collection: string, id: string, text: string) {
			const docs = (await enter(collection))!;
			if (!isDocumentId(id))
				throw new GwStorageError('invalid', 'The id may use letters, digits, dot, underscore and hyphen.');
			if (docs.has(id)) throw new GwStorageError('exists', `Document already exists: ${id}`);
			docs.set(id, { text, version: 1 });
			return { version: '1' };
		},
		async save(collection: string, id: string, text: string, version: string) {
			const doc = (await enter(collection))!.get(id);
			if (!doc) throw new GwStorageError('not-found', 'Document not found');
			if (version !== GW_ANY_VERSION && version !== String(doc.version)) {
				throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
			}
			doc.text = text;
			doc.version += 1;
			return { version: String(doc.version) };
		},
		async delete(collection: string, id: string, version: string) {
			const docs = (await enter(collection))!;
			const doc = docs.get(id);
			if (!doc) throw new GwStorageError('not-found', 'Document not found');
			if (version !== GW_ANY_VERSION && version !== String(doc.version)) {
				throw new GwStorageError('conflict', 'It changed since it was read. Reload it.');
			}
			docs.delete(id);
		},
	};

	fake.extensions = [
		{
			type: 'storageProvider',
			alias: 'Test.StorageProvider.Fake',
			name: 'Fake storage',
			api: async () => ({ default: () => provider }),
		},
	];
	return fake;
}

/** Remove the apps added with `mountApp()`. Call it in `afterEach`. */
export function unmountApps(): void {
	for (const app of document.querySelectorAll('gw-app')) app.remove();
	// An app writes its drafts when it goes. They are not for the next test.
	sessionStorage.clear();
	for (const key of Object.keys(localStorage)) if (key.startsWith('gewrit:draft:')) localStorage.removeItem(key);
}
