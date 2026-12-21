import { html, LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi } from '../editor/editor-context.ts';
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
let editors: State<GwEditorApi | undefined>;

beforeEach(() => {
	registry = new GwExtensionRegistry();
	commands = new GwCommandsManager(registry);
	editors = new State<GwEditorApi | undefined>(undefined);
});

afterEach(unmountAll);

const command = (api: GwCommandApi, meta?: GwCommandManifest['meta']) =>
	registry.register({ type: 'command', alias: 'Cmd', name: 'Cmd', meta, api: async () => ({ default: api }) });

async function mountButton(alias?: string): Promise<GwTestButton> {
	const root = await mount(
		provider(
			[GW_COMMANDS_CONTEXT, commands],
			[GW_EXTENSION_REGISTRY_CONTEXT, registry],
			[GW_EDITOR_CONTEXT, { current: editors }],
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

	it('has no label and no icon for a command without them, for an unknown one, and without a command', async () => {
		command({ execute: () => {} });
		for (const alias of ['Cmd', 'Missing', undefined]) {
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

	it('moves the focus to the editor after the command, when asked', async () => {
		command({ execute: () => {} });
		const focus = vi.fn();
		editors.set({ focus } as unknown as GwEditorApi);
		const button = await mountButton('Cmd');
		await button.command.run();
		expect(focus).not.toHaveBeenCalled();
		await button.command.run({ focusEditor: true });
		expect(focus).toHaveBeenCalledOnce();
	});

	it('does not fail when asked to focus an editor that is not there', async () => {
		command({ execute: () => {} });
		await expect((await mountButton('Cmd')).command.run({ focusEditor: true })).resolves.toBeUndefined();
	});
});
