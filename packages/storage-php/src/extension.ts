import type { GwAnyManifest } from '@gewrit/core';

/** Documents on a server that runs `apps/storage-php`. A site lists this package instead of `storage-local`. */
export const name = 'Storage (server)';

export const extensions: GwAnyManifest[] = [
	{
		type: 'storageProvider',
		alias: 'Gw.StorageProvider.Php',
		name: 'Server',
		// Above the browser, when a site lists both.
		weight: 10,
		api: () => import('./php-provider.ts'),
	},
	{
		type: 'setting',
		alias: 'Gw.Setting.StoragePhp.Url',
		name: 'Server URL',
		// The site owner sets it in gewrit.config.json: a path of the same site, relative to the page.
		meta: { key: 'storage-php.url', valueType: 'string', default: 'api/', scope: 'site' },
	},
];
