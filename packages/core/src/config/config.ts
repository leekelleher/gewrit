import type { GwSettingValue } from '../extension-registry/manifest-types.ts';

/** The static `gewrit.config.json`: which extension packages the app loads at boot, and the values of the site. */
export interface GewritConfig {
	/** Package module URLs. Each module exports `{ name, extensions }`. */
	packages: string[];
	/** The values of the site for `setting` extensions, by key (`"storage-local.collections": "blog, notes"`). */
	settings: Record<string, GwSettingValue>;
}

const isValue = (value: unknown): value is GwSettingValue =>
	typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

export async function loadConfig(url: string): Promise<GewritConfig> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
	const data: unknown = await response.json();
	if (
		typeof data !== 'object' ||
		data === null ||
		!Array.isArray((data as GewritConfig).packages) ||
		!(data as GewritConfig).packages.every((p) => typeof p === 'string')
	) {
		throw new Error(`${url} must be an object with a "packages" array of strings.`);
	}
	const { packages, settings = {} } = data as { packages: string[]; settings?: unknown };
	if (
		typeof settings !== 'object' ||
		settings === null ||
		Array.isArray(settings) ||
		!Object.values(settings).every(isValue)
	) {
		throw new Error(`The "settings" of ${url} must be an object of strings, numbers and booleans.`);
	}
	return { packages: [...packages], settings: { ...settings } as Record<string, GwSettingValue> };
}
