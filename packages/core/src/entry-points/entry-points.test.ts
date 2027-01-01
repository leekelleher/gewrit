import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import type { GwEntryPointApi, GwEntryPointManifest } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { GwEntryPointsManager } from './entry-points.ts';

function entryPoint(alias: string, api: GwEntryPointApi | (() => Promise<never>)): GwEntryPointManifest {
	return {
		type: 'entryPoint',
		alias,
		name: alias,
		api: typeof api === 'function' ? api : () => Promise.resolve({ default: api }),
	};
}

const command = (alias: string) => ({ type: 'command', alias, name: alias });

describe('GwEntryPointsManager', () => {
	let registry: GwExtensionRegistry;
	let host: HTMLElement;
	let report: Mock<(manifest: GwEntryPointManifest, error: unknown) => void>;
	let manager: GwEntryPointsManager;

	beforeEach(() => {
		registry = new GwExtensionRegistry();
		host = document.createElement('div');
		report = vi.fn<(manifest: GwEntryPointManifest, error: unknown) => void>();
		manager = new GwEntryPointsManager(registry, { host, consume: () => 'consumed' as never }, report);
	});

	afterEach(() => manager.stop());

	it('runs the registered entry points, and start() waits for them', async () => {
		let finished = false;
		registry.register(
			entryPoint('A', {
				onInit: async () => {
					await new Promise((resolve) => setTimeout(resolve, 10));
					finished = true;
				},
			}),
		);
		await manager.start();
		expect(finished).toBe(true);
	});

	it('gives the host, consume() and a registry', async () => {
		const onInit = vi.fn();
		registry.register(entryPoint('A', { onInit }));
		await manager.start();
		const ctx = onInit.mock.calls[0]![0];
		expect(ctx.host).toBe(host);
		expect(ctx.consume({} as never)).toBe('consumed');
		expect(typeof ctx.registry.register).toBe('function');
	});

	it('gives what an entry point registers the package of that entry point', async () => {
		const onInit: GwEntryPointApi['onInit'] = (ctx) => {
			ctx.registry.register(command('Added.One'));
			ctx.registry.registerMany([command('Added.Many')]);
		};
		registry.register(entryPoint('A', { onInit }), 'Letters');
		await manager.start();
		expect(registry.packageOf('Added.One')).toBe('Letters');
		expect(registry.packageOf('Added.Many')).toBe('Letters');
	});

	it('runs an entry point that is registered later, and only once', async () => {
		const onInit = vi.fn();
		await manager.start();
		registry.register(entryPoint('Late', { onInit }));
		registry.register(command('Other'));
		await vi.waitFor(() => expect(onInit).toHaveBeenCalledTimes(1));
	});

	it('runs only the new entry point when another one is registered', async () => {
		const first = vi.fn();
		const second = vi.fn();
		registry.register(entryPoint('A', { onInit: first }));
		await manager.start();
		registry.register(entryPoint('B', { onInit: second }));
		await vi.waitFor(() => expect(second).toHaveBeenCalledTimes(1));
		expect(first).toHaveBeenCalledTimes(1);
	});

	it('does nothing when started twice', async () => {
		const onInit = vi.fn();
		registry.register(entryPoint('A', { onInit }));
		await manager.start();
		await manager.start();
		expect(onInit).toHaveBeenCalledTimes(1);
	});

	it('calls the cleanup when the entry point is unregistered', async () => {
		const cleanup = vi.fn();
		registry.register(entryPoint('A', { onInit: () => cleanup }));
		await manager.start();
		registry.unregister('A');
		await vi.waitFor(() => expect(cleanup).toHaveBeenCalledTimes(1));
	});

	it('removes what the entry point registered, and leaves the rest', async () => {
		registry.register(command('Mine.Before'));
		registry.register(
			entryPoint('A', {
				onInit: ({ registry: scoped }) => {
					scoped.register(command('Dynamic.One'));
					scoped.registerMany([command('Dynamic.Two'), command('Dynamic.Three')]);
					scoped.unregister('Dynamic.Three');
					expect(scoped.get('Mine.Before')).toBeDefined();
					expect(scoped.byType('command').get().length).toBe(3);
				},
			}),
		);
		await manager.start();
		expect(registry.get('Dynamic.One')).toBeDefined();
		expect(registry.get('Dynamic.Three')).toBeUndefined();
		registry.unregister('A');
		await vi.waitFor(() => expect(registry.get('Dynamic.One')).toBeUndefined());
		expect(registry.get('Dynamic.Two')).toBeUndefined();
		expect(registry.get('Mine.Before')).toBeDefined();
	});

	it('does not fail when a registered extension is already gone at cleanup', async () => {
		registry.register(
			entryPoint('A', {
				onInit: ({ registry: scoped }) => {
					scoped.register(command('Dynamic.One'));
				},
			}),
		);
		await manager.start();
		registry.unregister('Dynamic.One');
		await expect(manager.stop()).resolves.toBeUndefined();
	});

	it('reports an entry point that throws, and runs the others', async () => {
		const onInit = vi.fn();
		const failing = entryPoint('Bad', {
			onInit: () => {
				throw new Error('nope');
			},
		});
		registry.registerMany([failing, entryPoint('Good', { onInit })]);
		await manager.start();
		expect(report).toHaveBeenCalledWith(failing, expect.objectContaining({ message: 'nope' }));
		expect(onInit).toHaveBeenCalled();
	});

	it('reports an entry point whose module does not load', async () => {
		const missing = entryPoint('Missing', () => Promise.reject(new Error('404')));
		registry.register(missing);
		await manager.start();
		expect(report).toHaveBeenCalledWith(missing, expect.objectContaining({ message: '404' }));
	});

	it('removes what a failed entry point registered before it threw', async () => {
		registry.register(
			entryPoint('Bad', {
				onInit: ({ registry: scoped }) => {
					scoped.register(command('Half'));
					throw new Error('nope');
				},
			}),
		);
		await manager.start();
		registry.unregister('Bad');
		await vi.waitFor(() => expect(registry.get('Half')).toBeUndefined());
	});

	it('logs a cleanup that throws, and still removes the extensions', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		registry.register(
			entryPoint('A', {
				onInit: ({ registry: scoped }) => {
					scoped.register(command('Dynamic.One'));
					return () => {
						throw new Error('stuck');
					};
				},
			}),
		);
		await manager.start();
		registry.unregister('A');
		await vi.waitFor(() => expect(registry.get('Dynamic.One')).toBeUndefined());
		expect(error).toHaveBeenCalledWith('The entry point "A" failed to clean up.', expect.any(Error));
		error.mockRestore();
	});

	it('cleans up every entry point on stop(), and stops following the registry', async () => {
		const cleanup = vi.fn();
		const onInit = vi.fn();
		registry.register(entryPoint('A', { onInit: () => cleanup }));
		await manager.start();
		await manager.stop();
		expect(cleanup).toHaveBeenCalledTimes(1);
		registry.register(entryPoint('B', { onInit }));
		await Promise.resolve();
		expect(onInit).not.toHaveBeenCalled();
	});

	it('can stop without having started', async () => {
		await expect(manager.stop()).resolves.toBeUndefined();
	});
});

describe('GwEntryPointsManager, conditions', () => {
	let registry: GwExtensionRegistry;
	let manager: GwEntryPointsManager;
	let gate: State<boolean>;
	let started: number;
	let cleaned: number;

	const conditional = (): GwEntryPointManifest => ({
		...entryPoint('Gated', {
			onInit: () => {
				started++;
				return () => void cleaned++;
			},
		}),
		conditions: [{ alias: 'Test.Gate' }],
	});

	beforeEach(() => {
		registry = new GwExtensionRegistry();
		gate = new State(false);
		started = 0;
		cleaned = 0;
		registry.register({
			type: 'condition',
			alias: 'Test.Gate',
			name: 'Gate',
			api: async () => ({ default: () => gate }),
		});
		manager = new GwEntryPointsManager(
			registry,
			{ host: document.createElement('div'), consume: () => 'consumed' as never },
			vi.fn(),
		);
	});

	afterEach(() => manager.stop());

	it('runs the entry point while its conditions are true, stops it when they turn false, and runs it again', async () => {
		registry.register(conditional());
		// start() does not wait for the conditions.
		await manager.start();
		expect(started).toBe(0);
		// Another entry point arrives while this one is followed.
		registry.register(entryPoint('Other', { onInit: () => {} }));
		gate.set(true);
		await vi.waitFor(() => expect(started).toBe(1));
		gate.set(false);
		await vi.waitFor(() => expect(cleaned).toBe(1));
		gate.set(true);
		await vi.waitFor(() => expect(started).toBe(2));
		// A condition that says true again does not run it twice.
		gate.set(true);
		expect(started).toBe(2);
	});

	it('stops following the conditions of an entry point that is unregistered, and cleans it up', async () => {
		registry.register(conditional());
		await manager.start();
		gate.set(true);
		await vi.waitFor(() => expect(started).toBe(1));
		registry.unregister('Gated');
		await vi.waitFor(() => expect(cleaned).toBe(1));
		gate.set(false);
		gate.set(true);
		expect(started).toBe(1);
	});

	it('follows an entry point that is registered after the start, and stops following when the manager stops', async () => {
		await manager.start();
		registry.register(conditional());
		gate.set(true);
		await vi.waitFor(() => expect(started).toBe(1));
		await manager.stop();
		expect(cleaned).toBe(1);
		gate.set(false);
		gate.set(true);
		expect(started).toBe(1);
	});
});
