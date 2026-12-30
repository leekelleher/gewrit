import type { GwConditionConfig, GwConditional, GwManifest } from '../extension-registry/manifest.ts';
import type { GwHostArgs, GwConditionManifest } from '../extension-registry/manifest-types.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { observeWhile, shallowArrayEqual } from '../state/observable.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';

/**
 * Follow one condition by alias. It is `undefined` until the condition's module has loaded, and `false` when no
 * condition has that alias, and when the module fails. A condition that registers later takes effect then.
 */
function observeCondition(
	registry: GwExtensionRegistry,
	config: GwConditionConfig,
	ctx: GwHostArgs,
): Observable<boolean | undefined> {
	const state = new State<boolean | undefined>(undefined);
	return observeWhile(state, () => {
		let current: GwConditionManifest | undefined;
		let stopInner: Unsubscribe | undefined;
		let generation = 0;
		let warned = false;
		const reset = (value: false | undefined): void => {
			generation++;
			stopInner?.();
			stopInner = undefined;
			state.set(value);
		};
		const stopRegistry = registry.byType('condition').subscribe((manifests) => {
			const next = manifests.find((manifest) => manifest.alias === config.alias);
			if (next && next === current) return;
			current = next;
			reset(next ? undefined : false);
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
					if (id === generation) stopInner = factory({ ...ctx, config }).subscribe((value) => state.set(!!value));
				})
				.catch((error: unknown) => {
					if (id === generation) state.set(false);
					console.error(`The condition "${config.alias}" failed.`, error);
				});
		});
		return () => {
			generation++;
			stopInner?.();
			stopRegistry();
		};
	});
}

const hasConditions = (manifest: GwConditional): boolean => !!manifest.conditions?.length;

/**
 * Follow a list of conditions: `true` while all of them are, and `false` as soon as one is not. It is `undefined`
 * while that is not known yet. No conditions means always `true`.
 * `ctx` is what each condition receives, next to its own entry.
 */
export function observeConditions(
	registry: GwExtensionRegistry,
	conditions: readonly GwConditionConfig[] | undefined,
	ctx: GwHostArgs,
): Observable<boolean | undefined> {
	if (!conditions?.length) return new State(true);
	const each = conditions.map((config) => observeCondition(registry, config, ctx));
	const state = new State<boolean | undefined>(undefined);
	return observeWhile(state, () => {
		const update = (): void => {
			const values = each.map((condition) => condition.get());
			state.set(values.includes(false) ? false : values.includes(undefined) ? undefined : true);
		};
		const stops = each.map((condition) => condition.subscribe(update, { immediate: false }));
		update();
		return () => {
			for (const stopCondition of stops) stopCondition();
		};
	});
}

/**
 * The manifests of one type, highest weight first, without the ones whose conditions are false.
 * Slots and the keybinding controller use it. It starts with the manifests that have no conditions.
 */
export function observeActive<T extends GwManifest & GwConditional>(
	registry: GwExtensionRegistry,
	type: string,
	ctx: GwHostArgs,
): Observable<readonly T[]> {
	const state = new State<readonly T[]>(
		registry
			.byType<T>(type)
			.get()
			.filter((manifest) => !hasConditions(manifest)),
	);
	return observeWhile(state, () => {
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
						visible.set(manifest, value === true);
						publish();
					}),
				);
			}
			publish();
		});
		return () => {
			stopRegistry();
			for (const stopConditions of stops.values()) stopConditions();
		};
	});
}

/**
 * Are all the conditions true now? It waits for the first answer of `observeConditions()`, and does not follow them.
 * A command that runs, and a palette source that gives its rows, use it.
 */
export function evaluateConditions(
	registry: GwExtensionRegistry,
	conditions: readonly GwConditionConfig[] | undefined,
	ctx: GwHostArgs,
): Promise<boolean> {
	return new Promise((resolve) => {
		let done = false;
		const stop: Unsubscribe = observeConditions(registry, conditions, ctx).subscribe((value) => {
			if (done || value === undefined) return;
			done = true;
			// Later: the answer can arrive before `subscribe` has returned `stop`.
			queueMicrotask(() => stop());
			resolve(value);
		});
	});
}
