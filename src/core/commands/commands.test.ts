import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGwContext } from '../context/context.ts';
import type { GwCommandApi, GwCommandManifest } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, provider, unmountAll } from '../test-utils.ts';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from './commands.ts';

const command = (alias: string, api: () => Promise<{ default: GwCommandApi }>): GwCommandManifest => ({
	type: 'command',
	alias,
	name: alias,
	api,
});

const TEST_CONTEXT = createGwContext<string>('Gw.Context.CommandsTest');

let registry: GwExtensionRegistry;
let commands: GwCommandsManager;
let host: HTMLElement;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
	registry = new GwExtensionRegistry();
	commands = new GwCommandsManager(registry);
	host = await mount(document.createElement('div'));
	error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	error.mockRestore();
	unmountAll();
});

describe('GwCommandsManager', () => {
	it('has a context token', () => {
		expect(GW_COMMANDS_CONTEXT.toString()).toContain('Gw.Context.Commands');
	});

	describe('execute', () => {
		it('runs a command with its host, and loads the API only once', async () => {
			const execute = vi.fn();
			const api = vi.fn(async () => ({ default: { execute } }));
			registry.register(command('Cmd', api));

			expect(await commands.execute('Cmd', host)).toBe(true);
			expect(await commands.execute('Cmd', host)).toBe(true);

			expect(api).toHaveBeenCalledTimes(1);
			expect(execute).toHaveBeenCalledTimes(2);
			expect(execute.mock.calls[0]![0].host).toBe(host);
		});

		it('lets a command read a context from its host', async () => {
			let value: string | undefined;
			registry.register(
				command('Cmd', async () => ({
					default: {
						execute: (ctx) => {
							value = ctx.consume(TEST_CONTEXT);
						},
					},
				})),
			);
			const root = await mount(provider([TEST_CONTEXT, 'provided']));
			const inner = document.createElement('div');
			root.append(inner);

			await commands.execute('Cmd', inner);
			expect(value).toBe('provided');
		});

		it('waits for an async command', async () => {
			let done = false;
			registry.register(
				command('Cmd', async () => ({
					default: {
						execute: async () => {
							await new Promise((resolve) => setTimeout(resolve, 5));
							done = true;
						},
					},
				})),
			);
			await commands.execute('Cmd', host);
			expect(done).toBe(true);
		});

		it('skips a disabled command', async () => {
			const execute = vi.fn();
			registry.register(command('Cmd', async () => ({ default: { execute, isEnabled: () => new State(false) } })));
			expect(await commands.execute('Cmd', host)).toBe(false);
			expect(execute).not.toHaveBeenCalled();
		});

		it('logs an unknown command, or one that is not a command', async () => {
			registry.register({ type: 'toolbarItem', alias: 'Item', name: 'Item' });
			expect(await commands.execute('Missing', host)).toBe(false);
			expect(await commands.execute('Item', host)).toBe(false);
			expect(error).toHaveBeenCalledTimes(2);
		});

		it('logs a command whose API fails to load, and tries again next time', async () => {
			const api = vi
				.fn<() => Promise<{ default: GwCommandApi }>>()
				.mockRejectedValueOnce(new Error('offline'))
				.mockResolvedValueOnce({ default: { execute: () => {} } });
			registry.register(command('Cmd', api));

			expect(await commands.execute('Cmd', host)).toBe(false);
			expect(error).toHaveBeenCalledWith(expect.stringContaining('"Cmd"'), expect.any(Error));
			expect(await commands.execute('Cmd', host)).toBe(true);
		});

		it('logs a command that throws', async () => {
			registry.register(
				command('Cmd', async () => ({
					default: {
						execute: () => {
							throw new Error('boom');
						},
					},
				})),
			);
			expect(await commands.execute('Cmd', host)).toBe(false);
			expect(error).toHaveBeenCalledWith(expect.stringContaining('failed'), expect.any(Error));
		});
	});

	describe('isEnabled', () => {
		const flush = () => new Promise((resolve) => setTimeout(resolve));

		it('is enabled when the command has no isEnabled', async () => {
			registry.register(command('Cmd', async () => ({ default: { execute: () => {} } })));
			const seen: boolean[] = [];
			const stop = commands.isEnabled('Cmd', host).subscribe((value) => seen.push(value));
			await flush();
			stop();
			expect(seen).toEqual([true]);
		});

		it('follows the isEnabled of the command', async () => {
			const enabled = new State(false);
			registry.register(command('Cmd', async () => ({ default: { execute: () => {}, isEnabled: () => enabled } })));
			const source = commands.isEnabled('Cmd', host);
			const seen: boolean[] = [];
			const stop = source.subscribe((value) => seen.push(value));
			expect(source.get()).toBe(true);
			await flush();
			expect(source.get()).toBe(false);
			enabled.set(true);
			stop();
			enabled.set(false);
			expect(seen).toEqual([true, false, true]);
		});

		it('can skip the first value', async () => {
			registry.register(command('Cmd', async () => ({ default: { execute: () => {} } })));
			const observer = vi.fn();
			const stop = commands.isEnabled('Cmd', host).subscribe(observer, { immediate: false });
			await flush();
			stop();
			expect(observer).not.toHaveBeenCalled();
		});

		it('is disabled for an unknown command', async () => {
			const source = commands.isEnabled('Missing', host);
			const stop = source.subscribe(() => {});
			await flush();
			stop();
			expect(source.get()).toBe(false);
		});

		it('does nothing when the subscriber leaves before the API loads', async () => {
			const isEnabled = vi.fn(() => new State(false));
			registry.register(command('Cmd', async () => ({ default: { execute: () => {}, isEnabled } })));
			const source = commands.isEnabled('Cmd', host);
			source.subscribe(() => {})();
			await flush();
			expect(isEnabled).not.toHaveBeenCalled();
			expect(source.get()).toBe(true);
		});

		it('is disabled, and logs, when isEnabled throws', async () => {
			registry.register(
				command('Cmd', async () => ({
					default: {
						execute: () => {},
						isEnabled: () => {
							throw new Error('boom');
						},
					},
				})),
			);
			const source = commands.isEnabled('Cmd', host);
			const stop = source.subscribe(() => {});
			await flush();
			stop();
			expect(source.get()).toBe(false);
			expect(error).toHaveBeenCalledWith(expect.stringContaining('enabled'), expect.any(Error));
		});
	});
});

describe('the conditions of a command', () => {
	const gate = new State(false);

	beforeEach(() => {
		gate.set(false);
		registry.registerMany([
			{ type: 'condition', alias: 'Test.Gate', name: 'Gate', api: async () => ({ default: () => gate }) },
			{
				...command('Gated', async () => ({ default: { execute: ran } })),
				conditions: [{ alias: 'Test.Gate' }],
			},
			command('Free', async () => ({ default: { execute: ran } })),
		]);
	});

	const ran = vi.fn();
	beforeEach(() => ran.mockClear());

	it('does not run the command while they are false, and runs it when they are true', async () => {
		expect(await commands.execute('Gated', host)).toBe(false);
		expect(ran).not.toHaveBeenCalled();
		gate.set(true);
		expect(await commands.execute('Gated', host)).toBe(true);
		expect(ran).toHaveBeenCalledOnce();
	});

	it('makes a command without conditions available, and follows the conditions of another', async () => {
		expect(commands.isAvailable('Free', host).get()).toBe(true);
		expect(commands.isAvailable('Missing', host).get()).toBe(true);
		const available = commands.isAvailable('Gated', host);
		const seen: boolean[] = [];
		const stop = available.subscribe((value) => seen.push(value));
		await vi.waitFor(() => expect(seen).toEqual([false]));
		gate.set(true);
		expect(seen).toEqual([false, true]);
		stop();
	});
});
