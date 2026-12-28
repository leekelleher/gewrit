// The public API of documents and storage. Other packages import it from '@gewrit/documents'.
// It is a file of its own, so that the dev server and the build give one instance of it, as they do for the core.
import type { GwStorageProviderManifest } from './storage.ts';

export { GW_DOCUMENT_CONTEXT, GwDocumentManager } from './document-manager.ts';
export type { GwDocumentState } from './document-manager.ts';
export type { GwDocumentView } from './view.ts';
export { GW_ANY_VERSION, GwStorageError, isDocumentId } from './storage.ts';
export type {
	GwCollection,
	GwDocumentSummary,
	GwStorageErrorKind,
	GwStorageProviderApi,
	GwStorageProviderFactory,
	GwStorageProviderManifest,
	GwStoredDocument,
} from './storage.ts';

declare module '@gewrit/core' {
	interface GwManifestTypes {
		storageProvider: GwStorageProviderManifest;
	}
}
