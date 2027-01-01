import { createGwContext } from '../context/context.ts';
import { select, shallowArrayEqual } from '../state/observable.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { GwManifest } from './manifest.ts';
import type { GwAnyManifest, GwManifestTypes } from './manifest-types.ts';

/** Holds the registered extension manifests, and lets consumers observe them by type. */
export class GwExtensionRegistry {
	readonly #manifests = new State<readonly GwManifest[]>([]);

	/** The package of each manifest that came with one, by alias. */
	readonly #packages = new Map<string, string>();

	/** `packageName` says where the manifest is from, for `packageOf()`. The package loader gives it. */
	register(manifest: GwManifest | GwAnyManifest, packageName?: string): void {
		if (!manifest || typeof manifest.type !== 'string' || !manifest.type) {
			throw new Error('An extension manifest needs a "type".');
		}
		if (typeof manifest.alias !== 'string' || !manifest.alias) {
			throw new Error(`The extension manifest of type "${manifest.type}" needs an "alias".`);
		}
		if (this.get(manifest.alias)) {
			throw new Error(`An extension with the alias "${manifest.alias}" is already registered.`);
		}
		// Before the manifests: their observers may ask for the package.
		if (packageName !== undefined) this.#packages.set(manifest.alias, packageName);
		this.#manifests.set([...this.#manifests.get(), manifest]);
	}

	registerMany(manifests: readonly (GwManifest | GwAnyManifest)[]): void {
		for (const manifest of manifests) this.register(manifest);
	}

	/** Remove a manifest. Returns false when the alias is not registered. */
	unregister(alias: string): boolean {
		const manifests = this.#manifests.get();
		const remaining = manifests.filter((manifest) => manifest.alias !== alias);
		if (remaining.length === manifests.length) return false;
		this.#packages.delete(alias);
		this.#manifests.set(remaining);
		return true;
	}

	get<M extends GwManifest = GwManifest>(alias: string): M | undefined {
		return this.#manifests.get().find((manifest) => manifest.alias === alias) as M | undefined;
	}

	/** The package that a manifest came with, or `undefined` for one that was registered without. */
	packageOf(alias: string): string | undefined {
		return this.#packages.get(alias);
	}

	/** Every manifest, in the order of registration. */
	all(): Observable<readonly GwManifest[]> {
		return select(this.#manifests, (manifests) => manifests);
	}

	/**
	 * The manifests of one type, highest weight first. It notifies only when that list changes.
	 * A known type name (a key of `GwManifestTypes`) gives the matching manifest type.
	 * For any other type, name the manifest type yourself: `byType<MyManifest>('my-type')`.
	 */
	byType<K extends keyof GwManifestTypes>(type: K): Observable<readonly GwManifestTypes[K][]>;
	byType<M extends GwManifest = GwManifest>(type: string): Observable<readonly M[]>;
	byType(type: string): Observable<readonly GwManifest[]> {
		return select(
			this.#manifests,
			(manifests) =>
				manifests.filter((manifest) => manifest.type === type).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0)),
			shallowArrayEqual,
		);
	}
}

export const GW_EXTENSION_REGISTRY_CONTEXT = createGwContext<GwExtensionRegistry>('Gw.Context.ExtensionRegistry');
