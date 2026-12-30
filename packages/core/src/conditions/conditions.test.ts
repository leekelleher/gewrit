import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GwConditionConfig, GwManifest } from '../extension-registry/manifest.ts';
import type { GwHostArgs, GwConditionFactory } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { evaluateConditions, observeActive, observeConditions } from './conditions.ts';

const ctx: GwHostArgs = {
	host: document.body,
	consume: () => {
		throw new Error('Nothing is provided in this test.');
	},
};

/** Let the lazy `api()` promises settle. */
const tick = () => new Promise((resolve) => setTimeout(resolve));

function condition(registry: GwExtensionRegistry, alias: string, factory: GwConditionFactory, weight = 0): void {
	registry.register({ type: 'condition', alias, name: alias, weight, api: async () => ({ default: factory }) });
}

describe('observeConditions', () => {
	afterEach(() => vi.restoreAllMocks());

	it('is always true without conditions', () => {
		const registry = new GwExtensionRegistry();
		for (const conditions of [undefined, []]) {
			const observable = observeConditions(registry, conditions, ctx);
			const seen: (boolean | undefined)[] = [];
			const stop = observable.subscribe((value) => seen.push(value));
			observable.subscribe((value) => seen.push(value), { immediate: false })();
			expect(observable.get()).toBe(true);
			expect(seen).toEqual([true]);
			stop();
		}
	});

	it('has no answer until the module loads, then follows the condition', async () => {
		const registry = new GwExtensionRegistry();
		const state = new State(true);
		condition(registry, 'Test.A', () => state);
		const observable = observeConditions(registry, [{ alias: 'Test.A' }], ctx);
		const seen: (boolean | undefined)[] = [];
		const stop = observable.subscribe((value) => seen.push(value));
		expect(observable.get()).toBeUndefined();
		await tick();
		expect(observable.get()).toBe(true);
		state.set(false);
		expect(observable.get()).toBe(false);
		expect(seen).toEqual([undefined, true, false]);
		stop();
	});

	it('does not start again when another condition registers', async () => {
		const registry = new GwExtensionRegistry();
		const factory = vi.fn<GwConditionFactory>(() => new State(true));
		condition(registry, 'Test.A', factory);
		observeConditions(registry, [{ alias: 'Test.A' }], ctx).subscribe(() => {});
		await tick();
		condition(registry, 'Test.B', () => new State(false));
		await tick();
		expect(factory).toHaveBeenCalledOnce();
	});

	it('gives each condition its own entry as config, and the context', async () => {
		const registry = new GwExtensionRegistry();
		const factory = vi.fn<GwConditionFactory>(() => new State(true));
		condition(registry, 'Test.A', factory);
		const config = { alias: 'Test.A', key: 'x', value: 3 };
		observeConditions(registry, [config], ctx).subscribe(() => {});
		await tick();
		expect(factory).toHaveBeenCalledWith({ ...ctx, config });
	});

	it('needs all conditions to be true', async () => {
		const registry = new GwExtensionRegistry();
		const [a, b] = [new State(true), new State(false)];
		condition(registry, 'Test.A', () => a);
		condition(registry, 'Test.B', () => b);
		const observable = observeConditions(registry, [{ alias: 'Test.A' }, { alias: 'Test.B' }], ctx);
		observable.subscribe(() => {});
		await tick();
		expect(observable.get()).toBe(false);
		b.set(true);
		expect(observable.get()).toBe(true);
		a.set(false);
		expect(observable.get()).toBe(false);
	});

	it('stays false for an unknown alias, and warns once', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		const observable = observeConditions(registry, [{ alias: 'Test.Missing' }], ctx);
		observable.subscribe(() => {});
		registry.register({ type: 'other', alias: 'Unrelated', name: 'Unrelated' });
		condition(registry, 'Test.Other', () => new State(true));
		await tick();
		expect(observable.get()).toBe(false);
		expect(warn).toHaveBeenCalledOnce();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Test.Missing"'));
	});

	it('turns true when the missing condition registers later', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		const observable = observeConditions(registry, [{ alias: 'Test.Late' }], ctx);
		observable.subscribe(() => {});
		condition(registry, 'Test.Late', () => new State(true));
		await tick();
		expect(observable.get()).toBe(true);
	});

	it('turns false when its condition is unregistered, and follows a replacement', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.A', () => new State(true));
		const observable = observeConditions(registry, [{ alias: 'Test.A' }], ctx);
		observable.subscribe(() => {});
		await tick();
		registry.unregister('Test.A');
		expect(observable.get()).toBe(false);
		condition(registry, 'Test.A', () => new State(true));
		await tick();
		expect(observable.get()).toBe(true);
	});

	it('stays false, and logs, when the module fails to load', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		registry.register({
			type: 'condition',
			alias: 'Test.Broken',
			name: 'Broken',
			api: () => Promise.reject(new Error('No module')),
		});
		const observable = observeConditions(registry, [{ alias: 'Test.Broken' }], ctx);
		observable.subscribe(() => {});
		await tick();
		expect(observable.get()).toBe(false);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"Test.Broken"'), expect.any(Error));
	});

	it('takes any other value of a condition as true or false, so that it always answers', async () => {
		const registry = new GwExtensionRegistry();
		for (const [alias, value, expected] of [
			['Test.Undefined', undefined, false],
			['Test.Null', null, false],
			['Test.Object', {}, true],
		] as const) {
			condition(registry, alias, () => new State(value as unknown as boolean));
			expect(await evaluateConditions(registry, [{ alias }], ctx), alias).toBe(expected);
		}
	});

	it('ignores the failure of a module that was replaced while it loaded', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		let fail!: (error: Error) => void;
		const api = () => new Promise<never>((_, reject) => (fail = reject));
		registry.register({ type: 'condition', alias: 'Test.A', name: 'A', api });
		const observable = observeConditions(registry, [{ alias: 'Test.A' }], ctx);
		const stop = observable.subscribe(() => {});
		registry.unregister('Test.A');
		condition(registry, 'Test.A', () => new State(true));
		await tick();
		fail(new Error('Too late'));
		await tick();
		expect(observable.get()).toBe(true);
		stop();
	});

	it('stays false, and logs, when the factory throws', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.Throws', () => {
			throw new Error('Nope');
		});
		const observable = observeConditions(registry, [{ alias: 'Test.Throws' }], ctx);
		observable.subscribe(() => {});
		await tick();
		expect(observable.get()).toBe(false);
		expect(error).toHaveBeenCalledOnce();
	});

	it('stops following when the subscriber leaves, even while the module loads', async () => {
		const registry = new GwExtensionRegistry();
		const state = new State(true);
		const factory = vi.fn<GwConditionFactory>(() => state);
		condition(registry, 'Test.A', factory);
		observeConditions(registry, [{ alias: 'Test.A' }], ctx).subscribe(() => {})();
		await tick();
		expect(factory).not.toHaveBeenCalled();

		const seen: (boolean | undefined)[] = [];
		const stop = observeConditions(registry, [{ alias: 'Test.A' }], ctx).subscribe((value) => seen.push(value));
		await tick();
		stop();
		state.set(false);
		expect(seen).toEqual([undefined, true]);
	});

	it('is false as soon as one condition is, while another still loads', async () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.No', () => new State(false));
		registry.register({ type: 'condition', alias: 'Test.Slow', name: 'Slow', api: () => new Promise(() => {}) });
		const observable = observeConditions(registry, [{ alias: 'Test.Slow' }, { alias: 'Test.No' }], ctx);
		const stop = observable.subscribe(() => {});
		await tick();
		expect(observable.get()).toBe(false);
		stop();
	});
});

interface Item extends GwManifest {
	conditions?: readonly GwConditionConfig[];
}

describe('observeActive', () => {
	const item = (alias: string, conditions?: GwConditionConfig[], weight?: number): Item => ({
		type: 'item',
		alias,
		name: alias,
		weight,
		conditions,
	});
	const aliases = (items: readonly Item[]) => items.map((manifest) => manifest.alias);

	it('lists the manifests of the type, highest weight first', () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([item('A'), item('B', undefined, 5), { type: 'other', alias: 'X', name: 'X' }]);
		const active = observeActive<Item>(registry, 'item', ctx);
		expect(aliases(active.get())).toEqual(['B', 'A']);
		const seen: string[][] = [];
		const stop = active.subscribe((items) => seen.push(aliases(items)));
		expect(seen).toEqual([['B', 'A']]);
		stop();
	});

	it('starts without the manifests that have conditions', () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.A', () => new State(true));
		registry.registerMany([item('A'), item('B', [{ alias: 'Test.A' }])]);
		expect(aliases(observeActive<Item>(registry, 'item', ctx).get())).toEqual(['A']);
	});

	it('adds a manifest when its conditions turn true, and removes it when they turn false', async () => {
		const registry = new GwExtensionRegistry();
		const state = new State(true);
		condition(registry, 'Test.A', () => state);
		registry.registerMany([item('A'), item('B', [{ alias: 'Test.A' }]), item('C')]);
		const active = observeActive<Item>(registry, 'item', ctx);
		const seen: string[][] = [];
		active.subscribe((items) => seen.push(aliases(items)));
		await tick();
		state.set(false);
		expect(seen).toEqual([
			['A', 'C'],
			['A', 'B', 'C'],
			['A', 'C'],
		]);
		expect(aliases(active.get())).toEqual(['A', 'C']);
	});

	it('follows manifests that register and unregister', async () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.A', () => new State(true));
		const active = observeActive<Item>(registry, 'item', ctx);
		active.subscribe(() => {});
		registry.register(item('A', [{ alias: 'Test.A' }]));
		await tick();
		expect(aliases(active.get())).toEqual(['A']);
		registry.register(item('B'));
		expect(aliases(active.get())).toEqual(['A', 'B']);
		registry.unregister('A');
		expect(aliases(active.get())).toEqual(['B']);
	});

	it('does not notify when the list stays the same', async () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.A', () => new State(true));
		registry.registerMany([item('A'), item('B', [{ alias: 'Test.A' }])]);
		const observer = vi.fn();
		observeActive<Item>(registry, 'item', ctx).subscribe(observer, { immediate: false });
		registry.register({ type: 'other', alias: 'X', name: 'X' });
		await tick();
		expect(observer).toHaveBeenCalledOnce();
	});

	it('stops following the conditions when the subscriber leaves', async () => {
		const registry = new GwExtensionRegistry();
		const state = new State(true);
		condition(registry, 'Test.A', () => state);
		registry.register(item('A', [{ alias: 'Test.A' }]));
		const observer = vi.fn();
		const stop = observeActive<Item>(registry, 'item', ctx).subscribe(observer);
		await tick();
		stop();
		observer.mockClear();
		state.set(false);
		registry.register(item('B'));
		expect(observer).not.toHaveBeenCalled();
	});
});

describe('evaluateConditions', () => {
	afterEach(() => vi.restoreAllMocks());

	it('is true without conditions', async () => {
		const registry = new GwExtensionRegistry();
		expect(await evaluateConditions(registry, undefined, ctx)).toBe(true);
		expect(await evaluateConditions(registry, [], ctx)).toBe(true);
	});

	it('waits for a module that loads slowly, and lets go of the condition after the answer', async () => {
		const registry = new GwExtensionRegistry();
		const stop = vi.fn();
		registry.register({
			type: 'condition',
			alias: 'Test.Slow',
			name: 'Slow',
			api: async () => {
				await new Promise((resolve) => setTimeout(resolve, 10));
				return {
					default: () => ({ get: () => true, subscribe: (observer: (v: boolean) => void) => (observer(true), stop) }),
				};
			},
		});
		expect(await evaluateConditions(registry, [{ alias: 'Test.Slow' }], ctx)).toBe(true);
		expect(stop).toHaveBeenCalledOnce();
	});

	it('is true when all the conditions are true, and false when one is not', async () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.Yes', () => new State(true));
		condition(registry, 'Test.No', () => new State(false));
		expect(await evaluateConditions(registry, [{ alias: 'Test.Yes' }], ctx)).toBe(true);
		expect(await evaluateConditions(registry, [{ alias: 'Test.Yes' }, { alias: 'Test.Yes' }], ctx)).toBe(true);
		expect(await evaluateConditions(registry, [{ alias: 'Test.Yes' }, { alias: 'Test.No' }], ctx)).toBe(false);
	});

	it('gives the condition its entry as config', async () => {
		const registry = new GwExtensionRegistry();
		condition(registry, 'Test.Config', ({ config }) => new State(config.value === 'yes'));
		expect(await evaluateConditions(registry, [{ alias: 'Test.Config', value: 'yes' }], ctx)).toBe(true);
		expect(await evaluateConditions(registry, [{ alias: 'Test.Config', value: 'no' }], ctx)).toBe(false);
	});

	it('is false for a condition that no extension has, with a warning', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await evaluateConditions(new GwExtensionRegistry(), [{ alias: 'Test.Missing' }], ctx)).toBe(false);
		expect(warn).toHaveBeenCalledWith('There is no condition "Test.Missing".');
	});

	it('is false for a condition that fails to load, or to start, with an error', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		registry.register({
			type: 'condition',
			alias: 'Test.Load',
			name: 'Load',
			api: () => Promise.reject(new Error('404')),
		});
		condition(registry, 'Test.Start', () => {
			throw new Error('boom');
		});
		expect(await evaluateConditions(registry, [{ alias: 'Test.Load' }], ctx)).toBe(false);
		expect(await evaluateConditions(registry, [{ alias: 'Test.Start' }], ctx)).toBe(false);
		expect(error).toHaveBeenCalledTimes(2);
	});
});
