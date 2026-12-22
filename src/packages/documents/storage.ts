import type { GwHostContext, GwManifest } from '@gewrit/core';

/** Why a storage call failed. The document manager and the commands decide what to tell the user from this. */
export type GwStorageErrorKind =
	/** The document changed since it was read (HTTP 412). Nothing was written. */
	| 'conflict'
	/** A document with this id already exists (HTTP 409). Nothing was written. */
	| 'exists'
	| 'not-found'
	/** The request was not valid: for example a bad id. */
	| 'invalid'
	/** Anything else: the server is down, the browser storage is full, there is no provider. */
	| 'failed';

/** What a storage provider throws. Providers turn their own failures (HTTP status codes, quota errors) into this. */
export class GwStorageError extends Error {
	readonly kind: GwStorageErrorKind;

	constructor(kind: GwStorageErrorKind, message: string, options?: ErrorOptions) {
		super(message, options);
		this.name = 'GwStorageError';
		this.kind = kind;
	}
}

export interface GwCollection {
	id: string;
	label: string;
}

/** A line in the list of documents. */
export interface GwDocumentSummary {
	id: string;
	/** Empty when the document has no title. */
	title: string;
	/** `YYYY-MM-DD`, when the document has a date. */
	date?: string;
}

export interface GwStoredDocument {
	id: string;
	text: string;
	/** Opaque. Give it back to `save()`. Do not parse it. */
	version: string;
}

/** An id that every storage accepts: letters, digits, dot, underscore and hyphen, starting with a letter or digit. */
export const isDocumentId = (id: string): boolean => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id);

/** Pass this as the version of `save()` or `delete()` to skip the check, whatever the current version is. */
export const GW_ANY_VERSION = '*';

/**
 * What a `storageProvider` extension offers. Documents live in collections and have an id that never changes.
 * Every method rejects with a `GwStorageError`.
 */
export interface GwStorageProviderApi {
	collections(): Promise<GwCollection[]>;
	/** The documents of a collection, newest first. */
	list(collection: string): Promise<GwDocumentSummary[]>;
	read(collection: string, id: string): Promise<GwStoredDocument>;
	/** Make a new document. Rejects with `exists` when the id is taken. Returns its version. */
	create(collection: string, id: string, text: string): Promise<{ version: string }>;
	/**
	 * Replace the text of a document. Rejects with `conflict` when `version` is not the current version of the document.
	 * `GW_ANY_VERSION` skips the check. Returns the new version.
	 */
	save(collection: string, id: string, text: string, version: string): Promise<{ version: string }>;
	/**
	 * Remove a document. Rejects with `not-found` when it is gone, and with `conflict` when `version` is not the current
	 * version of the document. `GW_ANY_VERSION` skips the check. A provider that cannot delete rejects with `failed`.
	 */
	delete(collection: string, id: string, version: string): Promise<void>;
}

/** Makes the API of a storage provider. It gets the same context as a command, so it can read settings. */
export type GwStorageProviderFactory = (ctx: GwHostContext) => GwStorageProviderApi;

/**
 * Where documents are kept. The app uses one provider: the one with the highest weight.
 * The module loads on first use. Its default export is a `GwStorageProviderFactory`, which runs once.
 */
export interface GwStorageProviderManifest extends GwManifest {
	type: 'storageProvider';
	api: () => Promise<{ default: GwStorageProviderFactory }>;
}
