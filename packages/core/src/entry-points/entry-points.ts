import type { GwHostArgs, GwEntryPointManifest, GwEntryPointRegistry } from '../extension-registry/manifest-types.ts';
import type { GwManifest } from '../extension-registry/manifest.ts';
import { observeConditions } from '../conditions/conditions.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { Unsubscribe } from '../state/state.ts';

/** The registry of one entry point. It remembers what the entry point registered, to remove it again. */
class GwScopedRegistry implements GwEntryPointRegistry {
	readonly #registry: GwExtensionRegistry;
	readonly #owned = new Set<string>();

	/** The package of the entry point: what it registers is from there too. */
	readonly #packageName: string | undefined;

	constructor(registry: GwExtensionRegistry, packageName: string | undefined) {
		this.#registry = registry;
		this.#packageName = packageName;
	}

	register: GwEntryPointRegistry['register'] = (manifest) => {
		this.#registry.register(manifest, this.#packageName);
		this.#owned.add(manifest.alias);
	};

	registerMany: GwEntryPointRegistry['registerMany'] = (manifests) => {
		for (const manifest of manifests) this.register(manifest);
	};

	unregister: GwEntryPointRegistry['unregister'] = (alias) => {
		this.#owned.delete(alias);
		return this.#registry.unregister(alias);
	};

	get = (<M extends GwManifest = GwManifest>(alias: string) =>
		this.#registry.get<M>(alias)) as GwEntryPointRegistry['get'];

	byType = ((type: string) => this.#registry.byType(type)) as GwEntryPointRegistry['byType'];

	/** Remove every extension that this entry point registered, and that is still there. */
	dispose(): void {
		for (const alias of this.#owned) this.#registry.unregister(alias);
		this.#owned.clear();
	}
}

interface Running {
	scoped: GwScopedRegistry;
	/** Resolves, never rejects, with the cleanup function of the entry point once it has started. */
	started: Promise<(() => void) | undefined>;
}

/**
 * Runs the `entryPoint` extensions. `start()` runs the registered ones, and then follows the registry:
 * a new entry point runs, and one that is unregistered is cleaned up. One that fails is passed to `report`.
 * An entry point with `conditions` runs while they are true: it is cleaned up when they turn false, and runs again
 * when they are true again.
 */
export class GwEntryPointsManager {
	readonly #registry: GwExtensionRegistry;
	readonly #ctx: GwHostArgs;
	readonly #report: (manifest: GwEntryPointManifest, error: unknown) => void;
	readonly #running = new Map<string, Running>();
	/** The entry points that have conditions: the manifest, and the way to stop following its conditions. */
	readonly #watching = new Map<string, { manifest: GwEntryPointManifest; stop: Unsubscribe }>();
	#stop?: Unsubscribe;

	/** `ctx` is what the entry points get, apart from a registry of their own. */
	constructor(
		registry: GwExtensionRegistry,
		ctx: GwHostArgs,
		report: (manifest: GwEntryPointManifest, error: unknown) => void,
	) {
		this.#registry = registry;
		this.#ctx = ctx;
		this.#report = report;
	}

	/** Run the entry points. Resolves when the ones that were registered now have started (or failed). */
	async start(): Promise<void> {
		if (this.#stop) return;
		const first: Promise<unknown>[] = [];
		this.#stop = this.#registry.byType('entryPoint').subscribe((manifests) => {
			const aliases = new Set(manifests.map((manifest) => manifest.alias));
			for (const [alias, { manifest, stop }] of this.#watching) {
				if (manifests.includes(manifest)) continue;
				stop();
				this.#watching.delete(alias);
			}
			for (const alias of this.#running.keys()) if (!aliases.has(alias)) void this.#end(alias);
			for (const manifest of manifests) {
				if (manifest.conditions?.length) this.#watch(manifest);
				else if (!this.#running.has(manifest.alias)) first.push(this.#run(manifest));
			}
		});
		// The entry points with conditions are not waited for: they start when their conditions are true.
		await Promise.all(first);
	}

	/** Stop following the registry, and clean up every entry point. */
	async stop(): Promise<void> {
		this.#stop?.();
		this.#stop = undefined;
		for (const { stop } of this.#watching.values()) stop();
		this.#watching.clear();
		await Promise.all([...this.#running.keys()].map((alias) => this.#end(alias)));
	}

	/** Run the entry point while its conditions are true. */
	#watch(manifest: GwEntryPointManifest): void {
		if (this.#watching.has(manifest.alias)) return;
		const stop = observeConditions(this.#registry, manifest.conditions, this.#ctx).subscribe((active) => {
			const running = this.#running.has(manifest.alias);
			if (active && !running) void this.#run(manifest);
			else if (!active && running) void this.#end(manifest.alias);
		});
		this.#watching.set(manifest.alias, { manifest, stop });
	}

	#run(manifest: GwEntryPointManifest): Promise<unknown> {
		const scoped = new GwScopedRegistry(this.#registry, this.#registry.packageOf(manifest.alias));
		const started = (async () => {
			try {
				const api = (await manifest.api()).default;
				const cleanup = await api.onInit({ ...this.#ctx, registry: scoped });
				return typeof cleanup === 'function' ? cleanup : undefined;
			} catch (error) {
				this.#report(manifest, error);
				return undefined;
			}
		})();
		this.#running.set(manifest.alias, { scoped, started });
		return started;
	}

	async #end(alias: string): Promise<void> {
		const running = this.#running.get(alias)!;
		this.#running.delete(alias);
		const cleanup = await running.started;
		try {
			cleanup?.();
		} catch (error) {
			console.error(`The entry point "${alias}" failed to clean up.`, error);
		}
		running.scoped.dispose();
	}
}
