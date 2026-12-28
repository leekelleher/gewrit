import { html, LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type { GwCommandApi, GwCommandManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, provider, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwCommandController } from './command.controller.ts';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from './commands.ts';

class GwTestButton extends LitElement {
	readonly command = new GwCommandController(this);
	protected override render() {
		return html`${this.command.label ?? ''}|${this.command.icon ?? ''}|${this.command.shortcut}|${this.command.enabled}`;
	}
}
const tag = uniqueTag();
customElements.define(tag, GwTestButton);

let registry: GwExtensionRegistry;
let commands: GwCommandsManager;
let editors: State<GwTextInputApi | undefined>;

beforeEach(() => {
	registry = new GwExtensionRegistry();
	commands = new GwCommandsManager(registry);
	editors = new State<GwTextInputApi | undefined>(undefined);
});

afterEach(unmountAll);

const command = (api: GwCommandApi, meta?: GwCommandManifest['meta']) =>
	registry.register({ type: 'command', alias: 'Cmd', name: 'Cmd', meta, api: async () => ({ default: api }) });

async function mountButton(alias?: string): Promise<GwTestButton> {
	const root = await mount(
		provider(
			[GW_COMMANDS_CONTEXT, commands],
			[GW_EXTENSION_REGISTRY_CONTEXT, registry],
			[GW_TEXT_INPUT_CONTEXT, { current: editors }],
		),
	);
	const button = new GwTestButton();
	button.command.command = alias;
	await mount(button, root);
	await settle();
	await button.updateComplete;
	return button;
}

const text = (button: GwTestButton) => button.renderRoot.textContent;

describe('GwCommandController', () => {
	it('reads the label and the icon from the command', async () => {
		command({ execute: () => {} }, { label: '#gw_bold', icon: 'bold' });
		const button = await mountButton('Cmd');
		expect(button.command.label).toBe('#gw_bold');
		expect(button.command.icon).toBe('bold');
		expect(text(button)).toContain('#gw_bold|bold|');
	});

	it('uses the name of a command that has no label, and has no icon for it', async () => {
		command({ execute: () => {} });
		const button = await mountButton('Cmd');
		expect(button.command.label).toBe('Cmd');
		expect(button.command.icon).toBeUndefined();
	});

	it('has no label and no icon for an unknown command, and without a command', async () => {
		command({ execute: () => {} });
		for (const alias of ['Missing', undefined]) {
			const error = vi.spyOn(console, 'error').mockImplementation(() => {});
			const button = await mountButton(alias);
			expect(button.command.label).toBeUndefined();
			expect(button.command.icon).toBeUndefined();
			error.mockRestore();
		}
	});

	it('shows the first keybinding of the command, and none when there is not one', async () => {
		command({ execute: () => {} });
		registry.register({ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'Mod+K U', command: 'Cmd' } });
		const bound = await mountButton('Cmd');
		expect(bound.command.shortcut).toMatch(/^(Ctrl|Cmd)\+K U$/);
		expect((await mountButton('Other')).command.shortcut).toBe('');
		expect((await mountButton()).command.shortcut).toBe('');
	});

	it('is enabled until the command says it is not, and follows it', async () => {
		const enabled = new State(false);
		command({ execute: () => {}, isEnabled: () => enabled });
		const button = await mountButton('Cmd');
		expect(button.command.enabled).toBe(false);
		enabled.set(true);
		await button.updateComplete;
		expect(button.command.enabled).toBe(true);
		expect(text(button)).toMatch(/true$/);
	});

	it('is not enabled without a command, or for an unknown one', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		expect((await mountButton()).command.enabled).toBe(false);
		expect((await mountButton('Missing')).command.enabled).toBe(false);
		error.mockRestore();
	});

	it('follows another command when it is set again, and ignores the same one', async () => {
		command({ execute: () => {} }, { label: 'First' });
		registry.register({
			type: 'command',
			alias: 'Two',
			name: 'Two',
			meta: { label: 'Second' },
			api: async () => ({ default: { execute: () => {} } }),
		});
		const button = await mountButton('Cmd');
		button.command.command = 'Cmd';
		expect(button.command.command).toBe('Cmd');
		button.command.command = 'Two';
		await settle();
		await button.updateComplete;
		expect(button.command.label).toBe('Second');
	});

	it('runs the command with the host as its host', async () => {
		const execute = vi.fn();
		command({ execute });
		const button = await mountButton('Cmd');
		await button.command.run();
		expect(execute).toHaveBeenCalledOnce();
		expect(execute.mock.calls[0]![0].host).toBe(button);
	});

	it('does nothing when it runs without a command, or before it has the commands', async () => {
		const execute = vi.fn();
		command({ execute });
		await (await mountButton()).command.run();
		const alone = new GwTestButton();
		alone.command.command = 'Cmd';
		await alone.command.run();
		expect(execute).not.toHaveBeenCalled();
		expect(alone.command.shortcut).toBe('');
	});
});

describe('GwCommandController, availability', () => {
	it('is available without a command, and without conditions', async () => {
		command({ execute: () => {} });
		expect((await mountButton(undefined)).command.available).toBe(true);
		expect((await mountButton('Cmd')).command.available).toBe(true);
	});

	it('follows the conditions of the command', async () => {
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
		const button = await mountButton('Gated');
		expect(button.command.available).toBe(false);
		gate.set(true);
		expect(button.command.available).toBe(true);
	});
});
