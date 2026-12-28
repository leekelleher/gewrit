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
	{
		type: 'setting',
		alias: 'Gw.Setting.StorageLocal.Collections',
		name: 'Collections',
		// The site owner sets it in gewrit.config.json: the ids of the collections, separated by commas.
		meta: { key: 'storage-local.collections', valueType: 'string', default: 'notes', scope: 'site' },
	},
];
