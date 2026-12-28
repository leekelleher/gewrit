import type { GwAnyManifest } from '@gewrit/core';

/** Documents on a server with the HTTP API of this package's README.md. A site lists this package instead of `storage-local`. */
export const name = 'Storage (server)';

export const extensions: GwAnyManifest[] = [
	{
		type: 'storageProvider',
		alias: 'Gw.StorageProvider.Http',
		name: 'Server',
		// Above the browser, when a site lists both.
		weight: 10,
		api: () => import('./http-provider.ts'),
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.StorageHttp.Url',
		name: 'Server URL',
		// The site owner sets it in gewrit.config.json: a path of the same site, relative to the page.
		meta: { key: 'storage-http.url', valueType: 'string', default: 'api/', scope: 'site' },
	},
];
