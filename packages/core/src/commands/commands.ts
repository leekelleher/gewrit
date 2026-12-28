import { evaluateConditions, observeConditions } from '../conditions/conditions.ts';
import { createGwContext } from '../context/context.ts';
import { consumeOnce } from '../context/consume-once.ts';
import type { GwCommandApi, GwHostArgs, GwCommandManifest } from '../extension-registry/manifest-types.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { observeWhile } from '../state/observable.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';

/**
 * Runs `command` extensions by alias. A command's API loads on first use, and then stays loaded.
 * Nothing here throws: a missing or failing command is logged, and `execute()` resolves to false.
 */
export class GwCommandsManager {
	readonly #registry: GwExtensionRegistry;
	readonly #stableHost: (() => HTMLElement | null | undefined) | undefined;
	readonly #apis = new Map<string, Promise<GwCommandApi | undefined>>();

	/**
	 * `stableHost` gives an element inside the app that stays. A command gets it as `host`, in place of the element that
	 * invoked it: that one can go while the command runs, for example when the workspace changes.
	 */
	constructor(registry: GwExtensionRegistry, stableHost?: () => HTMLElement | null | undefined) {
		this.#registry = registry;
		this.#stableHost = stableHost;
	}

	/**
	 * Run a command. `invoker` is the element that invoked it. Resolves to true when the command ran. It does not run
	 * when the conditions of the command are false, or when it is not enabled.
	 */
	async execute(alias: string, host: HTMLElement): Promise<boolean> {
		const api = await this.#api(alias);
		if (!api) return false;
		const ctx = this.#context(host);
		const { conditions } = this.#registry.get<GwCommandManifest>(alias)!;
		if (!(await evaluateConditions(this.#registry, conditions, ctx))) return false;
		try {
			if (api.isEnabled && !api.isEnabled(ctx).get()) return false;
			await api.execute(ctx);
			return true;
		} catch (error) {
			console.error(`The command "${alias}" failed.`, error);
			return false;
		}
	}

	/**
	 * Follow whether a command can run. It starts as `true` and loads the command's API when someone subscribes.
	 * An unknown command is disabled.
	 */
	isEnabled(alias: string, host: HTMLElement): Observable<boolean> {
		const state = new State(true);
		return observeWhile(state, () => {
			let stopped = false;
			let stopInner: Unsubscribe | undefined;
			void this.#api(alias).then((api) => {
				if (stopped) return;
				if (!api) return state.set(false);
				try {
					stopInner = api.isEnabled?.(this.#context(host)).subscribe((value) => state.set(value));
				} catch (error) {
					console.error(`The command "${alias}" could not report whether it is enabled.`, error);
					state.set(false);
				}
			});
			return () => {
				stopped = true;
				stopInner?.();
			};
		});
	}

	/**
	 * Follow whether a command is available: whether its `conditions` are true. A command that is not available
	 * is left out of the lists of commands, and does not run. It is `true` for a command without conditions.
	 */
	isAvailable(alias: string, host: HTMLElement): Observable<boolean> {
		const conditions = this.#registry.get<GwCommandManifest>(alias)?.conditions;
		return observeConditions(this.#registry, conditions, this.#context(host));
	}

	// Contexts are those around the invoker, such as a holder of a workspace, while it is there.
	#context(invoker: HTMLElement): GwHostArgs {
		const stable = this.#stableHost?.() ?? invoker;
		return { host: stable, consume: (context) => consumeOnce(invoker.isConnected ? invoker : stable, context) };
	}

	#api(alias: string): Promise<GwCommandApi | undefined> {
		let pending = this.#apis.get(alias);
		if (!pending) {
			pending = this.#load(alias);
			this.#apis.set(alias, pending);
			// Do not remember a failure: the command may be registered, or fixed, later.
			void pending.then((api) => {
				if (!api) this.#apis.delete(alias);
			});
		}
		return pending;
	}

	async #load(alias: string): Promise<GwCommandApi | undefined> {
		const manifest = this.#registry.get<GwCommandManifest>(alias);
		if (manifest?.type !== 'command') {
			console.error(`There is no command "${alias}".`);
			return undefined;
		}
		try {
			return (await manifest.api()).default;
		} catch (error) {
			console.error(`Could not load the command "${alias}".`, error);
			return undefined;
		}
	}
}

export const GW_COMMANDS_CONTEXT = createGwContext<GwCommandsManager>('Gw.Context.Commands');
