import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from '../commands/commands.ts';
import type { GwCommandApi, GwCommandManifest, GwToolbarItemManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, provider, settle, unmountAll } from '../test-utils.ts';
import { GwToolbarButtonElement } from './toolbar-button.element.ts';

let registry: GwExtensionRegistry;
let commands: GwCommandsManager;

beforeEach(() => {
	registry = new GwExtensionRegistry();
	commands = new GwCommandsManager(registry);
});

afterEach(unmountAll);

const item = (meta: GwToolbarItemManifest['meta']): GwToolbarItemManifest => ({
	type: 'toolbarItem',
	alias: 'Item',
	name: 'Item',
	meta,
});

const command = (api: GwCommandApi, meta?: GwCommandManifest['meta']) =>
	registry.register({ type: 'command', alias: 'Cmd', name: 'Cmd', meta, api: async () => ({ default: api }) });

async function mountButton(manifest?: GwToolbarItemManifest): Promise<GwToolbarButtonElement> {
	const root = await mount(provider([GW_COMMANDS_CONTEXT, commands], [GW_EXTENSION_REGISTRY_CONTEXT, registry]));
	const button = new GwToolbarButtonElement();
	button.manifest = manifest;
	await mount(button, root);
	await settle();
	await button.updateComplete;
	return button;
}

const inner = (button: GwToolbarButtonElement) => button.renderRoot.querySelector('button')!;

describe('GwToolbarButtonElement', () => {
	it('shows the label, and uses it as the tooltip and the accessible name', async () => {
		command({ execute: () => {} });
		const button = inner(await mountButton(item({ command: 'Cmd', label: 'Bold' })));
		expect(button.textContent?.trim()).toBe('Bold');
		expect(button.title).toBe('Bold');
		expect(button.getAttribute('aria-label')).toBe('Bold');
	});

	it('shows an icon instead of the label', async () => {
		command({ execute: () => {} });
		const button = inner(await mountButton(item({ command: 'Cmd', label: 'Bold', icon: 'bold' })));
		expect(button.querySelector('gw-icon')?.getAttribute('name')).toBe('bold');
		expect(button.textContent?.trim()).toBe('');
		expect(button.getAttribute('aria-label')).toBe('Bold');
	});

	it('uses the label and the icon of the command when it has none of its own', async () => {
		command({ execute: () => {} }, { label: 'Bold', icon: 'bold' });
		const button = inner(await mountButton(item({ command: 'Cmd' })));
		expect(button.getAttribute('aria-label')).toBe('Bold');
		expect(button.querySelector('gw-icon')?.getAttribute('name')).toBe('bold');
	});

	it('prefers its own label and icon to those of the command', async () => {
		command({ execute: () => {} }, { label: 'Bold', icon: 'bold' });
		const button = inner(await mountButton(item({ command: 'Cmd', label: 'Strong', icon: 'strong' })));
		expect(button.getAttribute('aria-label')).toBe('Strong');
		expect(button.querySelector('gw-icon')?.getAttribute('name')).toBe('strong');
	});

	it('translates a label that is a #key', async () => {
		command({ execute: () => {} });
		registry.register({
			type: 'localization',
			alias: 'En',
			name: 'En',
			meta: { culture: 'en' },
			localizations: async () => ({ default: { gw_bold: 'Bold' } }),
		});
		const button = inner(await mountButton(item({ command: 'Cmd', label: '#gw_bold' })));
		expect(button.getAttribute('aria-label')).toBe('Bold');
	});

	it('runs its command when clicked, with itself as the host', async () => {
		const execute = vi.fn();
		command({ execute });
		const element = await mountButton(item({ command: 'Cmd', label: 'Go' }));
		inner(element).click();
		await settle();
		expect(execute).toHaveBeenCalledOnce();
		expect(execute.mock.calls[0]![0].host).toBe(element);
	});

	it('shows no button without a command, for an unknown one, or without a manifest', async () => {
		const bare = { type: 'toolbarItem', alias: 'Bare', name: 'Bare' } as GwToolbarItemManifest;
		for (const manifest of [item({ label: 'Nothing' }), item({ command: 'Missing' }), bare, undefined]) {
			expect((await mountButton(manifest)).renderRoot.querySelector('button')).toBeNull();
		}
	});

	it('follows a new manifest', async () => {
		command({ execute: () => {} });
		const element = await mountButton(item({ label: 'Nothing' }));
		expect(element.renderRoot.querySelector('button')).toBeNull();
		element.manifest = item({ command: 'Cmd', label: 'Go' });
		await element.updateComplete;
		await settle();
		await element.updateComplete;
		expect(inner(element).textContent?.trim()).toBe('Go');
	});
});

describe('GwToolbarButtonElement, availability', () => {
	it('is hidden while it has no button, so that a group around it can hide too', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		expect((await mountButton(item({ command: 'Missing' }))).hidden).toBe(true);
		command({ execute: () => {} });
		expect((await mountButton(item({ command: 'Cmd' }))).hidden).toBe(false);
		error.mockRestore();
	});

	it('shows no button while the conditions of the command are false, and shows it when they are true', async () => {
		const gate = new State(false);
		registry.registerMany([
			{ type: 'condition', alias: 'Test.Gate', name: 'Gate', api: async () => ({ default: () => gate }) },
			{
				type: 'command',
				alias: 'Gated',
				name: 'Gated',
				conditions: [{ alias: 'Test.Gate' }],
				api: async () => ({ default: { execute: () => {} } }),
			},
		]);
		const button = await mountButton(item({ command: 'Gated', label: 'Gated' }));
		expect(button.renderRoot.querySelector('button')).toBeNull();
		gate.set(true);
		await button.updateComplete;
		expect(button.renderRoot.querySelector('button')).not.toBeNull();
	});
});
