import type { GwManifest } from '../extension-registry/manifest.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';

/** The module an extension package exports. It holds manifests only: nothing runs until an extension is used. */
export interface GwPackage {
	name: string;
	extensions: GwManifest[];
}

function isPackage(module: unknown): module is GwPackage {
	const candidate = module as Partial<GwPackage> | null;
	return typeof candidate?.name === 'string' && Array.isArray(candidate.extensions);
}

/**
 * Import the packages at `urls` (all at once; a relative URL is relative to the page) and register their extensions, in the order of `urls`.
 * A package that fails to import, has the wrong shape, or has a bad manifest is logged and skipped.
 * `report` gets each of those, by its name, or else its URL. Returns the names of the packages that loaded.
 */
export async function loadPackages(
	registry: GwExtensionRegistry,
	urls: readonly string[],
	report: (which: string) => void = () => {},
): Promise<string[]> {
	const modules = await Promise.all(
		urls.map(async (url): Promise<unknown> => {
			try {
				// A relative URL is relative to the page, not to this file.
				return await import(/* @vite-ignore */ new URL(url, document.baseURI).href);
			} catch (error) {
				console.error(`Could not import the package "${url}".`, error);
				return undefined;
			}
		}),
	);

	const loaded: string[] = [];
	modules.forEach((module, index) => {
		const url = urls[index]!;
		if (module === undefined) return report(url);
		if (!isPackage(module)) {
			console.error(`The package "${url}" must export a "name" and an "extensions" array.`);
			return report(url);
		}
		// A package registers completely or not at all.
		const registered: string[] = [];
		try {
			for (const manifest of module.extensions) {
				registry.register(manifest, module.name);
				registered.push(manifest.alias);
			}
			loaded.push(module.name);
		} catch (error) {
			for (const alias of registered) registry.unregister(alias);
			console.error(`Could not register the extensions of the package "${module.name}" (${url}).`, error);
			report(module.name);
		}
	});
	return loaded;
}
