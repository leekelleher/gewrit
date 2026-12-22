import { afterEach, describe, expect, it, vi } from 'vitest';
import { consumeOnce } from '../context/consume-once.ts';
import { ContextConsumer, createGwContext } from '../context/context.ts';
import type { GwContextFactory, GwContextManifest } from '../extension-registry/manifest-types.ts';
import { GW_SETTINGS_CONTEXT } from '../settings/settings.ts';
import { mount, settle, unmountAll } from '../test-utils.ts';
import { GwAppElement } from './app.element.ts';

const FIRST = createGwContext<string>('Test.Context.First');
const SECOND = createGwContext<string>('Test.Context.Second');

const context = (alias: string, factory: GwContextFactory, weight?: number): GwContextManifest => ({
	type: 'context',
	alias,
	name: alias,
	weight,
	api: async () => ({ default: factory }),
});

const notifications = async (app: GwAppElement) => {
	const host = app.shadowRoot!.querySelector('gw-notification-host')!;
	await host.updateComplete;
	return host.shadowRoot!.querySelectorAll('.item').length;
};

describe('the contexts of packages', () => {
	afterEach(() => {
		unmountAll();
		vi.restoreAllMocks();
	});

	it('are created at boot, highest weight first, and before the entry points', async () => {
		const app = await mount(new GwAppElement());
		let seen: unknown[] = [];
		app.registry.registerMany([
			context('Test.Second', ({ consume }) => ({ context: SECOND, value: `${consume(FIRST)} then second` })),
			context(
				'Test.First',
				({ consume }) => ({ context: FIRST, value: consume(GW_SETTINGS_CONTEXT) ? 'first' : '' }),
				10,
			),
			{
				type: 'entryPoint',
				alias: 'Test.Entry',
				name: 'Entry',
				api: async () => ({
					default: {
						onInit: ({ consume }) => void (seen = [consume(FIRST), consume(SECOND)]),
					},
				}),
			},
		]);
		await app.boot({ packages: [], settings: {} });
		expect(seen).toEqual(['first', 'first then second']);
		const child = document.createElement('div');
		app.shadowRoot!.querySelector('main')!.append(child);
		expect(consumeOnce(child, FIRST)).toBe('first');
		await app.entryPoints.stop();
	});

	it('reach a subscribing consumer that asked before they existed', async () => {
		const app = await mount(new GwAppElement());
		const tag = 'test-early-consumer';
		const got: string[] = [];
		class Early extends HTMLElement {
			addController(controller: { hostConnected?(): void }) {
				queueMicrotask(() => controller.hostConnected?.());
			}
			requestUpdate() {}
			connectedCallback() {
				new ContextConsumer(this as never, { context: FIRST, subscribe: true, callback: (v) => got.push(v) });
			}
		}
		customElements.define(tag, Early);
		app.shadowRoot!.querySelector('main')!.append(document.createElement(tag));
		await settle();
		expect(got).toEqual([]);
		app.registry.register(context('Test.First', () => ({ context: FIRST, value: 'late' })));
		await app.startContexts();
		expect(got).toEqual(['late']);
	});

	it('reports one that fails, and one that repeats a context, and creates the others', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const app = await mount(new GwAppElement());
		const stopped = vi.fn();
		app.registry.registerMany([
			context('Test.Broken', () => {
				throw new Error('nope');
			}),
			context('Test.First', () => ({ context: FIRST, value: 'one' })),
			context('Test.Again', () => ({ context: FIRST, value: 'two', stop: stopped })),
		]);
		await app.startContexts();
		expect(error).toHaveBeenCalledWith('The context "Test.Broken" failed.', expect.any(Error));
		expect(error).toHaveBeenCalledWith('The context "Test.Again" failed.', expect.any(Error));
		expect(stopped).toHaveBeenCalledOnce();
		expect(await notifications(app)).toBe(2);
		const child = document.createElement('div');
		app.shadowRoot!.querySelector('main')!.append(child);
		expect(consumeOnce(child, FIRST)).toBe('one');
	});

	it('are created once', async () => {
		const app = await mount(new GwAppElement());
		const factory = vi.fn(() => ({ context: FIRST, value: 'one' }));
		app.registry.register(context('Test.First', factory));
		await app.startContexts();
		await app.startContexts();
		expect(factory).toHaveBeenCalledOnce();
	});

	it('are stopped when the app disconnects', async () => {
		const app = await mount(new GwAppElement());
		const stopped = vi.fn();
		app.registry.register(context('Test.First', () => ({ context: FIRST, value: 'one', stop: stopped })));
		await app.startContexts();
		expect(stopped).not.toHaveBeenCalled();
		app.remove();
		expect(stopped).toHaveBeenCalledOnce();
	});

	it('are not created when they register after boot', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const app = await mount(new GwAppElement());
		await app.boot({ packages: [], settings: {} });
		const factory = vi.fn(() => ({ context: FIRST, value: 'one' }));
		app.registry.register(context('Test.Late', factory));
		app.registry.register({ type: 'command', alias: 'Test.Other', name: 'Other' });
		await settle();
		expect(factory).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('"Test.Late"'));
		await app.entryPoints.stop();
	});
});
