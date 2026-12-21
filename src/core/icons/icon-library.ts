import { loadOnce } from '../extension-registry/load-once.ts';
import type { GwIconsManifest } from '../extension-registry/manifest-types.ts';

const load = loadOnce<GwIconsManifest, Record<string, string>>('icons', (manifest) => manifest.icons(), {});

/**
 * Load icon sets and merge them into one name → SVG map. Each set loads once.
 * `manifests` come highest weight first, and the higher weight wins when two sets have the same name.
 */
export async function loadIcons(manifests: readonly GwIconsManifest[]): Promise<Record<string, string>> {
	const sets = await Promise.all(manifests.map(load));
	return Object.assign({}, ...sets.reverse());
}
