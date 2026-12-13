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
	{
		type: 'setting',
		alias: 'Gw.Setting.StorageHttp.Url',
		name: 'Server URL',
		// The site owner sets it in gewrit.config.json. A relative URL is relative to the page.
		meta: { key: 'storage-http.url', valueType: 'string', default: 'api/', scope: 'site' },
	},
];
