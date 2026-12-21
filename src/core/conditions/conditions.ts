import type { GwConditionConfig, GwConditional, GwManifest } from '../extension-registry/manifest.ts';
import type { GwCommandContext, GwConditionManifest } from '../extension-registry/manifest-types.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { shallowArrayEqual } from '../state/observable.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';

/**
 * Follow one condition by alias. It is `false` until the condition's module has loaded, when no condition has that
 * alias, and when the module fails. A condition that registers later takes effect then.
 */
function observeCondition(
	registry: GwExtensionRegistry,
	config: GwConditionConfig,
	ctx: GwCommandContext,
): Observable<boolean> {
	const state = new State(false);
	return {
		get: () => state.get(),
		subscribe(observer, options) {
			let current: GwConditionManifest | undefined;
			let stopInner: Unsubscribe | undefined;
			let generation = 0;
			let warned = false;
			const reset = (): void => {
				generation++;
				stopInner?.();
				stopInner = undefined;
				state.set(false);
			};
			const stopRegistry = registry.byType('condition').subscribe((manifests) => {
				const next = manifests.find((manifest) => manifest.alias === config.alias);
				if (next && next === current) return;
				current = next;
				reset();
				if (!next) {
					if (!warned) console.warn(`There is no condition "${config.alias}".`);
					warned = true;
					return;
				}
				const id = generation;
				// Not `.then(a, b)`: a throw from the factory must fail closed as well.
				void next
					.api()
					.then(({ default: factory }) => {
						if (id === generation) stopInner = factory({ ...ctx, config }).subscribe((value) => state.set(value));
					})
					.catch((error: unknown) => {
						console.error(`The condition "${config.alias}" failed.`, error);
					});
			});
			const stop = state.subscribe(observer, options);
			return () => {
				generation++;
				stopInner?.();
				stopRegistry();
				stop();
			};
		},
	};
}

const hasConditions = (manifest: GwConditional): boolean => !!manifest.conditions?.length;

/**
 * Follow a list of conditions: `true` while all of them are. No conditions means always `true`.
 * `ctx` is what each condition receives, next to its own entry. The value is `false` until all of them have answered.
 */
export function observeConditions(
	registry: GwExtensionRegistry,
	conditions: readonly GwConditionConfig[] | undefined,
	ctx: GwCommandContext,
): Observable<boolean> {
	if (!conditions?.length) return new State(true);
	const each = conditions.map((config) => observeCondition(registry, config, ctx));
	const state = new State(false);
	return {
		get: () => state.get(),
		subscribe(observer, options) {
			const update = (): void => state.set(each.every((condition) => condition.get()));
			const stops = each.map((condition) => condition.subscribe(update, { immediate: false }));
			update();
			const stop = state.subscribe(observer, options);
			return () => {
				stop();
				for (const stopCondition of stops) stopCondition();
			};
		},
	};
}

/**
 * The manifests of one type, highest weight first, without the ones whose conditions are false.
 * Slots and the keybinding controller use it. It starts with the manifests that have no conditions.
 */
export function observeActive<T extends GwManifest & GwConditional>(
	registry: GwExtensionRegistry,
	type: string,
	ctx: GwCommandContext,
): Observable<readonly T[]> {
	const state = new State<readonly T[]>(
		registry
			.byType<T>(type)
			.get()
			.filter((manifest) => !hasConditions(manifest)),
	);
	return {
		get: () => state.get(),
		subscribe(observer, options) {
			// A manifest with conditions has an entry. It stays hidden until its conditions say true.
			const stops = new Map<T, Unsubscribe>();
			const visible = new Map<T, boolean>();
			let list: readonly T[] = [];
			const publish = (): void => {
				const next = list.filter((manifest) => visible.get(manifest) ?? true);
				if (!shallowArrayEqual(state.get(), next)) state.set(next);
			};
			const stopRegistry = registry.byType<T>(type).subscribe((manifests) => {
				list = manifests;
				for (const [manifest, stop] of stops) {
					if (manifests.includes(manifest)) continue;
					stop();
					stops.delete(manifest);
					visible.delete(manifest);
				}
				for (const manifest of manifests) {
					if (!hasConditions(manifest) || stops.has(manifest)) continue;
					// Hidden until the conditions answer. The first answer arrives before `subscribe` returns.
					visible.set(manifest, false);
					stops.set(
						manifest,
						observeConditions(registry, manifest.conditions, ctx).subscribe((value) => {
							visible.set(manifest, value);
							publish();
						}),
					);
				}
				publish();
			});
			const stop = state.subscribe(observer, options);
			return () => {
				stop();
				stopRegistry();
				for (const stopConditions of stops.values()) stopConditions();
			};
		},
	};
}

/**
 * Are all the conditions true now? It waits for the modules of the conditions to load, and asks each one once. It is
 * `false` for a condition that no extension has, and for one that fails. No conditions means `true`.
 * A command that runs, and a palette source that gives its rows, use it: they ask once, and do not follow.
 */
export async function evaluateConditions(
	registry: GwExtensionRegistry,
	conditions: readonly GwConditionConfig[] | undefined,
	ctx: GwCommandContext,
): Promise<boolean> {
	for (const config of conditions ?? []) {
		const manifest = registry
			.byType('condition')
			.get()
			.find((candidate) => candidate.alias === config.alias);
		if (!manifest) {
			console.warn(`There is no condition "${config.alias}".`);
			return false;
		}
		try {
			const { default: factory } = await manifest.api();
			let value = false;
			factory({ ...ctx, config }).subscribe((next) => (value = next))();
			if (!value) return false;
		} catch (error) {
			console.error(`The condition "${config.alias}" failed.`, error);
			return false;
		}
	}
	return true;
}
