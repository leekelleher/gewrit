import type { GwLocalizationManifest, GwLocalizationTerm } from '../extension-registry/manifest-types.ts';

export type GwDictionary = Record<string, GwLocalizationTerm>;

const loaded = new WeakMap<GwLocalizationManifest, Promise<GwDictionary>>();

function load(manifest: GwLocalizationManifest): Promise<GwDictionary> {
	let pending = loaded.get(manifest);
	if (!pending) {
		pending = manifest.localizations().then(
			(module) => module.default,
			(error: unknown) => {
				console.error(`Could not load the localization "${manifest.alias}".`, error);
				return {};
			},
		);
		loaded.set(manifest, pending);
	}
	return pending;
}

/** The cultures to try for `da-DK`, most specific first: `da-dk`, `da`, then the fallback `en`. */
export function cultureChain(culture: string): string[] {
	const exact = culture.toLowerCase();
	const language = exact.split('-')[0]!;
	return [...new Set([exact, language, 'en'])];
}

/**
 * Merge the dictionaries that apply to `culture`. A term from a more specific culture wins over a less specific one.
 * Within one culture, the manifest with the higher weight wins. `manifests` come highest weight first.
 */
export async function loadDictionary(
	manifests: readonly GwLocalizationManifest[],
	culture: string,
): Promise<GwDictionary> {
	const leastSpecificFirst = cultureChain(culture).reverse();
	const dictionaries = await Promise.all(
		leastSpecificFirst.flatMap((wanted) =>
			manifests
				.filter((manifest) => manifest.meta.culture.toLowerCase() === wanted)
				.reverse()
				.map(load),
		),
	);
	return Object.assign({}, ...dictionaries);
}
