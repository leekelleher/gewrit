import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import { GW_KEYBINDINGS_CONTEXT } from '../commands/keybindings.controller.ts';
import { consumeOnce } from '../context/consume-once.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import { GW_SETTINGS_CONTEXT } from '../settings/settings.ts';
import { createGwContext } from '../context/context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type { GwElementManifest } from '../extension-registry/manifest.ts';
import type {
	GwHostArgs,
	GwConditionManifest,
	GwLocalizationManifest,
	GwWorkspaceManifest,
} from '../extension-registry/manifest-types.ts';
import { peek } from '../notification/notify.ts';
import { State } from '../state/state.ts';
import { appHost, deepText, layoutOf, mount, provider, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwAppElement } from './app.element.ts';

function item(alias: string, type: string, weight = 0): GwElementManifest {
	const elementName = uniqueTag('gw-item');
	customElements.define(elementName, class extends HTMLElement {});
	return { type, alias, name: alias, elementName, weight };
}

describe('gw-app', () => {
	afterEach(unmountAll);

	/** A mounted app that shows its workspace. */
	const shell = async () => {
		const app = await mount(new GwAppElement());
		await app.startContexts();
		await settle();
		return app;
	};

	const manifestsIn = (slot: Element) =>
		[...slot.shadowRoot!.children].map((el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias);

	/** The aliases of the workspaces that the app shows. */
	const shown = (app: GwAppElement) => manifestsIn(app.shadowRoot!.querySelector('gw-extension-slot')!);

	it('shows the empty workspace when no package adds one', async () => {
		const app = await shell();
		await vi.waitFor(() => expect(shown(app)).toEqual(['Gw.Workspace.Empty']));
		await vi.waitFor(() => expect(deepText(app)).toContain('Nothing to edit'));
	});

	it('gives the empty workspace a header, a labelled toolbar, a main region and a footer', async () => {
		const app = await shell();
		await vi.waitFor(() => expect(layoutOf(app).querySelector('header nav#toolbar')).not.toBeNull());
		expect(layoutOf(app).querySelector('nav')!.getAttribute('aria-label')).toBe('Toolbar');
		expect(layoutOf(app).querySelector('main slot')).not.toBeNull();
		expect(layoutOf(app).querySelector('footer')).not.toBeNull();
	});

	it('fills the toolbar from registered manifests', async () => {
		const app = await shell();
		app.registry.registerMany([item('Toolbar.Low', 'toolbarItem'), item('Toolbar.High', 'toolbarItem', 10)]);
		await vi.waitFor(() =>
			expect(manifestsIn(layoutOf(app).querySelector('nav gw-extension-slot')!)).toEqual([
				'Toolbar.High',
				'Gw.ToolbarItem.Palette',
				'Toolbar.Low',
			]),
		);
	});

	it('shows only the active workspace with the highest weight', async () => {
		const app = await mount(new GwAppElement());
		const on = new State(false);
		app.registry.registerMany([
			item('Workspace.Low', 'workspace'),
			{ ...item('Workspace.High', 'workspace', 10), conditions: [{ alias: 'Test.On' }] } as GwWorkspaceManifest,
			{
				type: 'condition',
				alias: 'Test.On',
				name: 'On',
				api: async () => ({ default: () => on }),
			} as GwConditionManifest,
		]);
		// A condition may read a context, so no workspace shows before the contexts exist.
		await settle();
		expect(app.shadowRoot!.querySelector('gw-extension-slot')).toBeNull();
		await app.startContexts();
		await vi.waitFor(() => expect(shown(app)).toEqual(['Workspace.Low']));
		on.set(true);
		await vi.waitFor(() => expect(shown(app)).toEqual(['Workspace.High']));
		on.set(false);
		await vi.waitFor(() => expect(shown(app)).toEqual(['Workspace.Low']));
	});

	it('gives a workspace without the layout no toolbar', async () => {
		const app = await shell();
		app.registry.register(item('Workspace.Bare', 'workspace'));
		await vi.waitFor(() => expect(shown(app)).toEqual(['Workspace.Bare']));
		expect(app.shadowRoot!.querySelector('gw-extension-slot')!.shadowRoot!.querySelector('nav')).toBeNull();
		expect(app.shadowRoot!.querySelector('nav')).toBeNull();
	});

	it('provides the commands and the editor holder to its descendants', async () => {
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		appHost(app).append(child);
		expect(consumeOnce(child, GW_COMMANDS_CONTEXT)).toBe(app.commands);
		expect(consumeOnce(child, GW_TEXT_INPUT_CONTEXT)).toBe(app.textInput);
		expect(app.textInput.current.get()).toBeUndefined();
	});

	it('follows the --gw-color-scheme token, and the system without it', async () => {
		const app = await mount(new GwAppElement());
		expect(getComputedStyle(app).colorScheme).toBe('light dark');
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		expect(getComputedStyle(app).colorScheme).toBe('dark');
		document.documentElement.style.removeProperty('--gw-color-scheme');
	});

	// WCAG 2.2: 3:1 for the parts of controls (1.4.11), 4.5:1 for text (1.4.3).
	it.each(['light', 'dark'])('has colours with enough contrast in the %s scheme', async (scheme) => {
		document.documentElement.style.setProperty('--gw-color-scheme', scheme);
		const app = await mount(new GwAppElement());
		const probe = document.createElement('span');
		app.shadowRoot!.append(probe);

		const luminance = (token: string): number => {
			probe.style.color = `var(--gw-${token})`;
			const [r, g, b] = getComputedStyle(probe)
				.color.match(/[\d.]+/g)!
				.map((value) => Number(value) / 255)
				.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
			return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
		};
		const ratio = (one: string, other: string): number => {
			const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
			return (high! + 0.05) / (low! + 0.05);
		};

		for (const background of ['bg', 'surface']) {
			expect(ratio('border', background), `border on ${background}`).toBeGreaterThanOrEqual(3);
			for (const token of ['fg', 'danger', 'warning', 'positive']) {
				expect(ratio(token, background), `${token} on ${background}`).toBeGreaterThanOrEqual(4.5);
			}
		}
		document.documentElement.style.removeProperty('--gw-color-scheme');
	});

	it('runs the command of a keybinding when its keys are pressed inside the app', async () => {
		const app = await mount(new GwAppElement());
		const execute = vi.fn();
		app.registry.registerMany([
			{ type: 'command', alias: 'Cmd', name: 'Cmd', api: async () => ({ default: { execute } }) },
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		const host = appHost(app);
		host.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, composed: true }));
		await settle();
		expect(execute).toHaveBeenCalledOnce();
	});

	it('offers the conditions of the core, which load on first use', async () => {
		const app = await mount(new GwAppElement());
		for (const alias of ['Gw.Condition.TextInputFocused', 'Gw.Condition.Setting']) {
			const { default: factory } = await app.registry.get<GwConditionManifest>(alias)!.api();
			expect(factory).toBeTypeOf('function');
		}
	});

	it('runs a keybinding that needs the focus in the editor only while the editor has it', async () => {
		const app = await mount(new GwAppElement());
		const execute = vi.fn();
		const area = document.createElement('input');
		const engine = document.createElement('div');
		engine.append(area);
		app.registry.registerMany([
			{ type: 'command', alias: 'Cmd', name: 'Cmd', api: async () => ({ default: { execute } }) },
			{
				type: 'keybinding',
				alias: 'Kb',
				name: 'Kb',
				conditions: [{ alias: 'Gw.Condition.TextInputFocused' }],
				meta: { key: 'F2', command: 'Cmd' },
			},
		]);
		app.textInput.current.set({
			text: new State(''),
			getText: () => '',
			element: engine,
		} as unknown as GwTextInputApi);
		const host = appHost(app);
		host.append(engine);
		await settle();
		const press = (target: HTMLElement) =>
			target.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, composed: true }));
		// The condition loads lazily: keep pressing until it applies.
		area.focus();
		await vi.waitFor(() => {
			press(area);
			expect(execute).toHaveBeenCalled();
		});
		// The earlier presses run the command a moment later: wait for them.
		await settle();
		execute.mockClear();
		area.blur();
		press(host);
		await settle();
		expect(execute).not.toHaveBeenCalled();
	});

	it('runs a keybinding when nothing has the focus, with a host that can reach the contexts', async () => {
		const app = await mount(new GwAppElement());
		let reached: unknown;
		const execute = vi.fn((ctx: GwHostArgs) => {
			reached = ctx.consume(GW_COMMANDS_CONTEXT);
		});
		app.registry.registerMany([
			{ type: 'command', alias: 'Cmd', name: 'Cmd', api: async () => ({ default: { execute } }) },
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
		await settle();
		expect(execute).toHaveBeenCalledOnce();
		expect(reached).toBe(app.commands);
	});

	it('runs a keybinding with a host inside the app when nothing has the focus before the first render', () => {
		const app = new GwAppElement();
		let host: unknown;
		app.registry.registerMany([
			{
				type: 'command',
				alias: 'Cmd',
				name: 'Cmd',
				api: async () => ({
					default: {
						execute: (ctx: GwHostArgs) => {
							host = ctx.host;
						},
					},
				}),
			},
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		document.body.append(app);
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
		return vi.waitFor(() => expect(host).toBe(appHost(app))).finally(() => app.remove());
	});

	it('says in the footer which chord waits for its second key', async () => {
		const app = await shell();
		app.registry.register({
			type: 'keybinding',
			alias: 'Kb',
			name: 'Kb',
			meta: { key: 'Alt+K Alt+S', command: 'Cmd' },
		});
		const footer = await vi.waitFor(() => layoutOf(app).querySelector('footer')!);
		// The footer is not a live region itself: each item that says something is one.
		expect(footer.hasAttribute('role')).toBe(false);
		// The text is in the footer item, which the footer slot renders.
		const status = () =>
			footer
				.querySelector('gw-extension-slot')!
				.shadowRoot!.querySelector('gw-pending-chord')
				?.shadowRoot?.textContent?.trim() ?? '';
		const press = (key: string) =>
			document.body.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true }));
		await vi.waitFor(() => expect(footer.querySelector('gw-extension-slot')!.shadowRoot!.children).toHaveLength(2));
		expect(status()).toBe('');
		const chord = footer.querySelector('gw-extension-slot')!.shadowRoot!.querySelector('gw-pending-chord')!;
		expect(chord.shadowRoot!.querySelector('[role="status"]')).not.toBeNull();
		press('k');
		await vi.waitFor(() => expect(status()).toContain('Alt+K pressed. Waiting for the second key.'));
		press('x');
		await vi.waitFor(() => expect(status()).toBe(''));
	});

	it('fills the header and the footer from registered manifests', async () => {
		const app = await shell();
		app.registry.registerMany([item('Header.One', 'headerItem'), item('Footer.One', 'footerItem', 5)]);
		await settle();
		const aliases = (selector: string) =>
			[...layoutOf(app).querySelector(selector)!.shadowRoot!.children].map(
				(el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias,
			);
		expect(aliases('header .items gw-extension-slot')).toEqual(['Header.One']);
		await vi.waitFor(() =>
			expect(aliases('footer gw-extension-slot')).toEqual([
				'Footer.One',
				'Gw.FooterItem.PendingChord',
				'Gw.FooterItem.Status',
			]),
		);
	});

	it('provides the keybindings to its descendants', async () => {
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		appHost(app).append(child);
		expect(consumeOnce(child, GW_KEYBINDINGS_CONTEXT).pending.get()).toBeUndefined();
	});

	it('registers its own English terms', async () => {
		const app = await mount(new GwAppElement());
		const terms = (await app.registry.get<GwLocalizationManifest>('Gw.Localization.Core.En')!.localizations()).default;
		expect(terms.gw_close).toBe('Close');
	});

	it('opens modals in the modal host', async () => {
		const app = await mount(new GwAppElement());
		app.modals.open(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-modal-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('dialog[open]')).toHaveLength(1);
	});

	it('gives entry points the app contexts, even though the app cannot request its own', async () => {
		const app = await mount(new GwAppElement());
		let seen: unknown[] = [];
		let failure: unknown;
		app.registry.register({
			type: 'entryPoint',
			alias: 'Test.EntryPoint',
			name: 'Test',
			api: async () => ({
				default: {
					onInit(ctx) {
						seen = [ctx.host, ctx.consume(GW_SETTINGS_CONTEXT)];
						try {
							ctx.consume(createGwContext('Test.Nothing'));
						} catch (error) {
							failure = error;
						}
					},
				},
			}),
		});
		await app.entryPoints.start();
		expect(seen).toEqual([app, app.settings]);
		expect(String(failure)).toContain('Nothing provides the context "Test.Nothing"');
		await app.entryPoints.stop();
	});

	it('provides the settings to its descendants', async () => {
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		appHost(app).append(child);
		expect(consumeOnce(child, GW_SETTINGS_CONTEXT)).toBe(app.settings);
	});

	it('shows a notification when an entry point fails, and still starts', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const app = await mount(new GwAppElement());
		app.registry.register({
			type: 'entryPoint',
			alias: 'Test.Broken',
			name: 'Broken one',
			api: async () => ({
				default: {
					onInit() {
						throw new Error('nope');
					},
				},
			}),
		});
		await app.entryPoints.start();
		const host = app.shadowRoot!.querySelector('gw-notification-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(1);
		expect(error).toHaveBeenCalledWith('The entry point "Test.Broken" failed.', expect.any(Error));
		await app.entryPoints.stop();
		error.mockRestore();
	});

	describe('boot', () => {
		const packageUrl = (alias: string, withSetting = false) => {
			const extensions = [
				{ type: 'command', alias, name: alias },
				...(withSetting
					? [
							{
								type: 'setting',
								alias: `${alias}.Setting`,
								name: 'S',
								meta: { key: 'test.boot', valueType: 'string', default: 'x', scope: 'site' },
							},
						]
					: []),
			];
			const url = URL.createObjectURL(
				new Blob([`export const name = 'p'; export const extensions = ${JSON.stringify(extensions)};`], {
					type: 'text/javascript',
				}),
			);
			return url;
		};

		it('configures the settings, loads the packages and starts the entry points, then sets the config', async () => {
			const app = await mount(new GwAppElement());
			const url = packageUrl('Test.Boot', true);
			const order: string[] = [];
			app.registry.register({
				type: 'entryPoint',
				alias: 'Test.Boot.Entry',
				name: 'Entry',
				api: async () => ({
					default: {
						onInit() {
							order.push(`entry:${String(app.settings.get('test.boot'))}:${String(app.config)}`);
						},
					},
				}),
			});
			const config = { packages: [url], settings: { 'test.boot': 'from-site' } };
			await app.boot(config);
			expect(app.registry.get('Test.Boot')).toBeDefined();
			expect(order).toEqual(['entry:from-site:undefined']);
			expect(app.config).toBe(config);
			await app.entryPoints.stop();
			URL.revokeObjectURL(url);
		});

		it('shows a notification for a package that does not load, and still boots', async () => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => {});
			const app = await mount(new GwAppElement());
			await app.boot({ packages: ['http://localhost:1/missing.js'], settings: {} });
			const host = app.shadowRoot!.querySelector('gw-notification-host')!;
			await host.updateComplete;
			expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(1);
			expect(app.config).toBeDefined();
			await app.entryPoints.stop();
			error.mockRestore();
		});

		it('says in place of the editor that it could not start', async () => {
			const app = await mount(new GwAppElement());
			app.failBoot();
			await vi.waitFor(() =>
				expect(app.shadowRoot!.querySelector('[role="alert"]')?.textContent).toContain('gewrit.config.json'),
			);
		});

		it('removes the workspace when it fails after showing it', async () => {
			const app = await mount(new GwAppElement());
			await app.startContexts();
			await app.updateComplete;
			expect(app.shadowRoot!.querySelector('gw-extension-slot')).not.toBeNull();
			app.failBoot();
			await app.updateComplete;
			expect(app.shadowRoot!.querySelector('gw-extension-slot')).toBeNull();
		});

		it('says that the editor is read-only until boot is done', async () => {
			let finish!: () => void;
			const started = new Promise<void>((resolve) => (finish = resolve));
			const app = await mount(new GwAppElement());
			app.registry.register({
				type: 'entryPoint',
				alias: 'Test.EntryPoint.Slow',
				name: 'Slow',
				api: async () => ({ default: { onInit: () => started } }),
			});
			expect(app.textInput.readOnly!.get()).toBe(false);
			const booted = app.boot({ packages: [], settings: {} });
			expect(app.textInput.readOnly!.get()).toBe(true);
			finish();
			await booted;
			expect(app.textInput.readOnly!.get()).toBe(false);
		});

		it('rejects a second boot', async () => {
			const app = await mount(new GwAppElement());
			await app.boot({ packages: [], settings: {} });
			await expect(app.boot({ packages: [], settings: {} })).rejects.toThrow('The app has booted already.');
			await app.entryPoints.stop();
		});
	});

	it('shows notifications in the notification host', async () => {
		const app = await mount(new GwAppElement());
		app.notifications.open(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-notification-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(1);
	});
});

describe('gw-app, when the workspace changes', () => {
	afterEach(unmountAll);

	const shell = async () => {
		const app = await mount(new GwAppElement());
		await app.startContexts();
		return app;
	};

	it('runs a command with a host that stays, so that a removed button can still be one', async () => {
		const app = await shell();
		const button = document.createElement('button');
		appHost(app).append(button);
		app.registry.register({
			type: 'command',
			alias: 'Cmd',
			name: 'Cmd',
			api: async () => ({
				default: {
					execute: ({ host, consume }) => {
						button.remove();
						consume(GW_COMMANDS_CONTEXT);
						consumeOnce(host, GW_COMMANDS_CONTEXT);
					},
				},
			}),
		});
		expect(await app.commands.execute('Cmd', button)).toBe(true);
	});

	it('runs a command with the invoker as host before the app has rendered', async () => {
		const app = new GwAppElement();
		const invoker = document.createElement('button');
		let host: unknown;
		app.registry.register({
			type: 'command',
			alias: 'Cmd',
			name: 'Cmd',
			api: async () => ({
				default: {
					execute: (args) => {
						host = args.host;
					},
				},
			}),
		});
		await app.commands.execute('Cmd', invoker);
		expect(host).toBe(invoker);
	});

	it('announces a status in a live region that stays', async () => {
		const app = await shell();
		const region = app.shadowRoot!.querySelector('[role="status"]')!;
		app.registry.register(item('Workspace.Other', 'workspace'));
		peek(appHost(app), { message: 'Kept' });
		await vi.waitFor(() => expect(region.textContent!.trim()).toBe('Kept'));
		expect(app.shadowRoot!.querySelector('[role="status"]')).toBe(region);
	});
});

describe('gw-app, the contexts of a command', () => {
	afterEach(unmountAll);

	const LOCAL = createGwContext<string>('Test.Local');

	it('are those around the element that invoked it, also for its conditions', async () => {
		const app = await mount(new GwAppElement());
		await app.startContexts();
		const local = provider([LOCAL, 'near']);
		const invoker = document.createElement('button');
		local.append(invoker);
		appHost(app).append(local);
		const seen: unknown[] = [];
		app.registry.register({
			type: 'condition',
			alias: 'Test.Near',
			name: 'Near',
			api: async () => ({ default: ({ consume }) => new State(consume(LOCAL) === 'near') }),
		});
		app.registry.register({
			type: 'command',
			alias: 'Cmd',
			name: 'Cmd',
			conditions: [{ alias: 'Test.Near' }],
			api: async () => ({
				default: {
					execute: ({ consume }) => {
						seen.push(consume(LOCAL));
					},
				},
			}),
		});
		expect(await app.commands.execute('Cmd', invoker)).toBe(true);
		expect(seen).toEqual(['near']);
	});
});
