import type { GwGroupable, GwManifest } from './manifest.ts';
import type { GwGroupManifest } from './manifest-types.ts';

/** The manifests of a group, or one manifest without a group. */
export interface GwGroupSection<T> {
	group?: GwGroupManifest;
	manifests: T[];
}

/**
 * Put manifests, highest weight first, in sections: a group takes its place by its own weight, among the manifests
 * without a group. Sections of equal weight keep the order of their first manifest.
 */
export function groupManifests<T extends GwManifest & GwGroupable>(
	manifests: readonly T[],
	groups: readonly GwGroupManifest[],
): GwGroupSection<T>[] {
	const sections: GwGroupSection<T>[] = [];
	const byAlias = new Map<string, GwGroupSection<T>>();
	for (const manifest of manifests) {
		const group = groups.find((candidate) => candidate.alias === manifest.group);
		let section = group && byAlias.get(group.alias);
		if (!section) {
			section = { group, manifests: [] };
			sections.push(section);
			if (group) byAlias.set(group.alias, section);
		}
		section.manifests.push(manifest);
	}
	const weight = ({ group, manifests }: GwGroupSection<T>) => (group ?? manifests[0]!).weight ?? 0;
	return sections.sort((a, b) => weight(b) - weight(a));
}
