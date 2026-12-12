/** The static `gewrit.config.json`: which extension packages the app loads at boot. */
export interface GewritConfig {
	/** Package module URLs. Each module exports `{ name, extensions }`. */
	packages: string[];
}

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
	return { packages: [...(data as GewritConfig).packages] };
}
