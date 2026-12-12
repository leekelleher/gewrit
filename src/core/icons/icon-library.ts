import type { GwIconsManifest } from '../extension-registry/manifest-types.ts';

const loaded = new WeakMap<GwIconsManifest, Promise<Record<string, string>>>();

function load(manifest: GwIconsManifest): Promise<Record<string, string>> {
	let pending = loaded.get(manifest);
	if (!pending) {
		pending = manifest.icons().then(
			(module) => module.default,
			(error: unknown) => {
				console.error(`Could not load the icons "${manifest.alias}".`, error);
				return {};
			},
		);
		loaded.set(manifest, pending);
	}
	return pending;
}

/**
 * Load icon sets and merge them into one name → SVG map. Each set loads once.
 * `manifests` come highest weight first, and the higher weight wins when two sets have the same name.
 */
export async function loadIcons(manifests: readonly GwIconsManifest[]): Promise<Record<string, string>> {
	const sets = await Promise.all(manifests.map(load));
	return Object.assign({}, ...sets.reverse());
}
