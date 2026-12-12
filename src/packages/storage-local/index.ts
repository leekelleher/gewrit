import type { GwAnyManifest } from '@gewrit/core';

/** Documents in the browser (localStorage), for a Gewrit with no server. */
export const name = 'Storage (browser)';

export const extensions: GwAnyManifest[] = [
	{
		type: 'storageProvider',
		alias: 'Gw.StorageProvider.Local',
		name: 'This browser',
		api: () => import('./local-provider.ts'),
	},
];
