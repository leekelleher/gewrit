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

	describe('isAvailable', () => {
		const flush = () => new Promise((resolve) => setTimeout(resolve));

		it('is true for a command without conditions', () => {
			registry.register(command('Cmd', async () => ({ default: { execute: () => {} } })));
			expect(commands.isAvailable('Cmd', host).get()).toBe(true);
		});

		it('is false for an unknown command, and turns true when the command registers', () => {
			const source = commands.isAvailable('Cmd', host);
			const seen: boolean[] = [];
			const stop = source.subscribe((value) => seen.push(value));
			registry.register(command('Cmd', async () => ({ default: { execute: () => {} } })));
			registry.unregister('Cmd');
			stop();
			expect(seen).toEqual([false, true, false]);
		});

		it('follows the conditions, also of a command that registers late', async () => {
			const gate = new State(false);
			registry.register({
				type: 'condition',
				alias: 'Test.Gate',
				name: 'Gate',
				api: async () => ({ default: () => gate }),
			});
			const source = commands.isAvailable('Cmd', host);
			const seen: boolean[] = [];
			const stop = source.subscribe((value) => seen.push(value));
			registry.register({
				...command('Cmd', async () => ({ default: { execute: () => {} } })),
				conditions: [{ alias: 'Test.Gate' }],
			});
			await flush();
			gate.set(true);
			stop();
			gate.set(false);
			expect(seen).toEqual([false, true]);
		});

		it('does not load the module of the command', async () => {
			const api = vi.fn(async () => ({ default: { execute: () => {} } }));
			registry.register(command('Cmd', api));
			const stop = commands.isAvailable('Cmd', host).subscribe(() => {});
			await flush();
			stop();
			expect(api).not.toHaveBeenCalled();
		});
	});
});
