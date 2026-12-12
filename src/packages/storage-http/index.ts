import type { GwAnyManifest } from '@gewrit/core';

/** Documents on a Gewrit server, through the HTTP API at `api/` next to the page. */
export const name = 'Storage (HTTP)';

export const extensions: GwAnyManifest[] = [
	{
		type: 'storageProvider',
		alias: 'Gw.StorageProvider.Http',
		name: 'HTTP server',
		// Above storage-local: with both listed, the server wins.
		weight: 10,
		api: () => import('./http-provider.ts'),
	},
];
