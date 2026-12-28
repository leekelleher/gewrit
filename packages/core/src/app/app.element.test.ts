import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import { GW_KEYBINDINGS_CONTEXT } from '../commands/keybindings.controller.ts';
import { consumeOnce } from '../context/consume-once.ts';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import { GW_SETTINGS_CONTEXT } from '../settings/settings.ts';
import { createGwContext } from '../context/context.ts';
import type { GwEditorApi } from '../editor/editor-context.ts';
import type { GwElementManifest } from '../extension-registry/manifest.ts';
import type {
	GwHostContext,
	GwConditionManifest,
	GwLocalizationManifest,
	GwWorkspaceManifest,
} from '../extension-registry/manifest-types.ts';
import { State } from '../state/state.ts';
import { mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwAppElement } from './app.element.ts';

function item(alias: string, type: string, weight = 0): GwElementManifest {
	const elementName = uniqueTag('gw-item');
	customElements.define(elementName, class extends HTMLElement {});
	return { type, alias, name: alias, elementName, weight };
}

describe('gw-app', () => {
	afterEach(unmountAll);

	it('renders a toolbar with a labelled nav', async () => {
		const app = await mount(new GwAppElement());
		expect(app.shadowRoot!.querySelector('header nav#toolbar')?.getAttribute('aria-label')).toBe('Toolbar');
	});

	it('fills the toolbar and the editor from registered manifests', async () => {
		const app = await mount(new GwAppElement());
		app.registry.registerMany([
			item('Toolbar.Low', 'toolbarItem'),
			item('Toolbar.High', 'toolbarItem', 10),
			item('Editor.One', 'editor', 1),
			item('Editor.Two', 'editor'),
		]);
		await settle();
		const slotItems = (selector: string) =>
			[...app.shadowRoot!.querySelector(selector)!.shadowRoot!.children].map(
				(el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias,
			);
		expect(slotItems('nav gw-extension-slot')).toEqual(['Toolbar.High', 'Gw.ToolbarItem.Palette', 'Toolbar.Low']);
		expect(slotItems('main gw-extension-slot')).toEqual(['Editor.One']);
	});

	it('shows the active workspace with the highest weight in place of the editor', async () => {
		const app = await mount(new GwAppElement());
		const on = new State(false);
		app.registry.registerMany([
			item('Editor.One', 'editor'),
			item('Workspace.Low', 'workspace'),
			{ ...item('Workspace.High', 'workspace', 10), conditions: [{ alias: 'Test.On' }] } as GwWorkspaceManifest,
			{
				type: 'condition',
				alias: 'Test.On',
				name: 'On',
				api: async () => ({ default: () => on }),
			} as GwConditionManifest,
		]);
		app.registry.unregister('Workspace.Low');
		// A condition may read a context, so workspaces count from when the contexts exist.
		await settle();
		on.set(true);
		await settle();
		expect(app.shadowRoot!.querySelector('main gw-extension-slot')!.getAttribute('type')).not.toBe('workspace');
		on.set(false);
		await app.startContexts();
		const shown = () =>
			[...app.shadowRoot!.querySelector('main gw-extension-slot')!.shadowRoot!.children].map(
				(el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias,
			);
		await vi.waitFor(() => expect(shown()).toEqual(['Editor.One']));
		on.set(true);
		await vi.waitFor(() => expect(shown()).toEqual(['Workspace.High']));
		app.registry.register(item('Workspace.Low', 'workspace'));
		await settle();
		expect(shown()).toEqual(['Workspace.High']);
		on.set(false);
		await vi.waitFor(() => expect(shown()).toEqual(['Workspace.Low']));
		app.registry.unregister('Workspace.Low');
		await vi.waitFor(() => expect(shown()).toEqual(['Editor.One']));
	});

	it('provides the commands and the editor holder to its descendants', async () => {
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		app.shadowRoot!.querySelector('main')!.append(child);
		expect(consumeOnce(child, GW_COMMANDS_CONTEXT)).toBe(app.commands);
		expect(consumeOnce(child, GW_EDITOR_CONTEXT)).toBe(app.editor);
		expect(app.editor.current.get()).toBeUndefined();
	});

	it('follows the --gw-color-scheme token, and the system without it', async () => {
		const app = await mount(new GwAppElement());
		expect(getComputedStyle(app).colorScheme).toBe('light dark');
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		expect(getComputedStyle(app).colorScheme).toBe('dark');
		document.documentElement.style.removeProperty('--gw-color-scheme');
	});

	it('runs the command of a keybinding when its keys are pressed inside the app', async () => {
		const app = await mount(new GwAppElement());
		const execute = vi.fn();
		app.registry.registerMany([
			{ type: 'command', alias: 'Cmd', name: 'Cmd', api: async () => ({ default: { execute } }) },
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		const main = app.shadowRoot!.querySelector('main')!;
		main.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, composed: true }));
		await settle();
		expect(execute).toHaveBeenCalledOnce();
	});

	it('offers the conditions of the core, which load on first use', async () => {
		const app = await mount(new GwAppElement());
		for (const alias of ['Gw.Condition.EditorFocused', 'Gw.Condition.Setting']) {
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
				conditions: [{ alias: 'Gw.Condition.EditorFocused' }],
				meta: { key: 'F2', command: 'Cmd' },
			},
		]);
		app.editor.current.set({
			text: new State(''),
			getText: () => '',
			element: engine,
			editing: new State(true),
		} as unknown as GwEditorApi);
		const main = app.shadowRoot!.querySelector('main')!;
		main.append(engine);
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
		press(main);
		await settle();
		expect(execute).not.toHaveBeenCalled();
	});

	it('runs a keybinding when nothing has the focus, with a host that can reach the contexts', async () => {
		const app = await mount(new GwAppElement());
		let reached: unknown;
		const execute = vi.fn((ctx: GwHostContext) => {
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

	it('runs a keybinding with the app as host when nothing has the focus before the first render', () => {
		const app = new GwAppElement();
		let host: unknown;
		app.registry.registerMany([
			{
				type: 'command',
				alias: 'Cmd',
				name: 'Cmd',
				api: async () => ({
					default: {
						execute: (ctx: GwHostContext) => {
							host = ctx.host;
						},
					},
				}),
			},
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		document.body.append(app);
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
		return vi.waitFor(() => expect(host).toBe(app)).finally(() => app.remove());
	});

	it('says in the footer which chord waits for its second key', async () => {
		const app = await mount(new GwAppElement());
		app.registry.register({
			type: 'keybinding',
			alias: 'Kb',
			name: 'Kb',
			meta: { key: 'Alt+K Alt+S', command: 'Cmd' },
		});
		const footer = app.shadowRoot!.querySelector('footer')!;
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
		const app = await mount(new GwAppElement());
		app.registry.registerMany([item('Header.One', 'headerItem'), item('Footer.One', 'footerItem', 5)]);
		await settle();
		const aliases = (selector: string) =>
			[...app.shadowRoot!.querySelector(selector)!.shadowRoot!.children].map(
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
		app.shadowRoot!.querySelector('main')!.append(child);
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
		app.shadowRoot!.querySelector('main')!.append(child);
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
				expect(app.shadowRoot!.querySelector('main [role="alert"]')?.textContent).toContain('gewrit.config.json'),
			);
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
			expect(app.editor.readOnly!.get()).toBe(false);
			const booted = app.boot({ packages: [], settings: {} });
			expect(app.editor.readOnly!.get()).toBe(true);
			finish();
			await booted;
			expect(app.editor.readOnly!.get()).toBe(false);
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
