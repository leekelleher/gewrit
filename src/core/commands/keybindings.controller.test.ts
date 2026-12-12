import { LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GwEditorApi, GwEditorContext } from '../editor/editor-context.ts';
import type { GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwCommandsManager } from './commands.ts';
import { GwKeybindingsController, matchesKey } from './keybindings.controller.ts';

const key = (init: KeyboardEventInit & { key: string }) => new KeyboardEvent('keydown', init);

describe('matchesKey', () => {
	it('matches a plain key, ignoring case', () => {
		expect(matchesKey(key({ key: 'F2' }), 'f2')).toBe(true);
		expect(matchesKey(key({ key: 'F3' }), 'F2')).toBe(false);
	});

	it('maps Mod to Ctrl, or to Cmd on macOS', () => {
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Mod+B', false)).toBe(true);
		expect(matchesKey(key({ key: 'b', metaKey: true }), 'Mod+B', false)).toBe(false);
		expect(matchesKey(key({ key: 'b', metaKey: true }), 'Mod+B', true)).toBe(true);
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Mod+B', true)).toBe(false);
	});

	it('uses the host platform by default', () => {
		const mac = /mac|iphone|ipad/i.test(navigator.platform);
		expect(matchesKey(key({ key: 'b', ctrlKey: !mac, metaKey: mac }), 'Mod+B')).toBe(true);
	});

	it('needs exactly the modifiers of the spec', () => {
		const spec = 'Mod+Shift+H';
		expect(matchesKey(key({ key: 'H', ctrlKey: true, shiftKey: true }), spec, false)).toBe(true);
		expect(matchesKey(key({ key: 'h', ctrlKey: true }), spec, false)).toBe(false);
		expect(matchesKey(key({ key: 'H', ctrlKey: true, shiftKey: true, altKey: true }), spec, false)).toBe(false);
		expect(matchesKey(key({ key: 'a', altKey: true, ctrlKey: true, metaKey: true }), 'Alt+Ctrl+Meta+A')).toBe(true);
	});

	it('rejects an unknown modifier or an empty key', () => {
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Super+B')).toBe(false);
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'constructor+B')).toBe(false);
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Ctrl+')).toBe(false);
	});
});

const binding = (alias: string, keySpec: string, command: string, weight?: number): GwKeybindingManifest => ({
	type: 'keybinding',
	alias,
	name: alias,
	weight,
	meta: { key: keySpec, command },
});

describe('GwKeybindingsController', () => {
	let registry: GwExtensionRegistry;
	let commands: GwCommandsManager;
	let execute: ReturnType<typeof vi.spyOn>;
	let app: LitElement;
	let child: HTMLElement;

	beforeEach(async () => {
		registry = new GwExtensionRegistry();
		commands = new GwCommandsManager(registry);
		execute = vi.spyOn(commands, 'execute').mockResolvedValue(true);

		class TestApp extends LitElement {
			readonly keybindings = new GwKeybindingsController(this, registry, commands);
		}
		const tag = uniqueTag();
		customElements.define(tag, TestApp);
		app = await mount(new TestApp());
		child = document.createElement('button');
		app.append(child);
	});

	afterEach(unmountAll);

	const press = (init: KeyboardEventInit & { key: string }) => {
		const event = new KeyboardEvent('keydown', { bubbles: true, composed: true, cancelable: true, ...init });
		child.dispatchEvent(event);
		return event;
	};

	it('runs the command of a matching keybinding, with the focused element as host', () => {
		registry.register(binding('Kb', 'Ctrl+B', 'Cmd'));
		const event = press({ key: 'b', ctrlKey: true });
		expect(execute).toHaveBeenCalledWith('Cmd', child);
		expect(event.defaultPrevented).toBe(true);
	});

	it('lets other keys through', () => {
		registry.register(binding('Kb', 'Ctrl+B', 'Cmd'));
		const event = press({ key: 'x', ctrlKey: true });
		expect(execute).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(false);
	});

	it('picks the matching keybinding with the highest weight', () => {
		registry.register(binding('Low', 'Ctrl+B', 'Low.Cmd', 1));
		registry.register(binding('High', 'Ctrl+B', 'High.Cmd', 5));
		press({ key: 'b', ctrlKey: true });
		expect(execute).toHaveBeenCalledOnce();
		expect(execute).toHaveBeenCalledWith('High.Cmd', child);
	});

	it('ignores a keybinding without a key', () => {
		registry.register({ type: 'keybinding', alias: 'Bad', name: 'Bad' });
		registry.register(binding('Kb', 'Ctrl+B', 'Cmd'));
		press({ key: 'b', ctrlKey: true });
		expect(execute).toHaveBeenCalledWith('Cmd', child);
	});

	it('leaves a key press that something else already handled', () => {
		registry.register(binding('Kb', 'Ctrl+B', 'Cmd'));
		child.addEventListener('keydown', (event) => event.preventDefault());
		press({ key: 'b', ctrlKey: true });
		expect(execute).not.toHaveBeenCalled();
	});

	it('stops listening when the host disconnects', () => {
		registry.register(binding('Kb', 'Ctrl+B', 'Cmd'));
		app.remove();
		press({ key: 'b', ctrlKey: true });
		expect(execute).not.toHaveBeenCalled();
	});

	it('ignores a key press while the user is composing text', () => {
		registry.register(binding('Kb', 'Enter', 'Cmd'));
		const event = press({ key: 'Enter', isComposing: true });
		expect(execute).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(false);
	});
});

describe('GwKeybindingsController, editor scope', () => {
	let registry: GwExtensionRegistry;
	let commands: GwCommandsManager;
	let execute: ReturnType<typeof vi.spyOn>;
	let editor: GwEditorContext;
	let editing: boolean;
	let engine: HTMLElement;
	let outside: HTMLElement;

	const scoped = (alias: string, keySpec: string, command: string, weight?: number): GwKeybindingManifest => ({
		...binding(alias, keySpec, command, weight),
		meta: { key: keySpec, command, scope: 'editor' },
	});

	beforeEach(async () => {
		registry = new GwExtensionRegistry();
		commands = new GwCommandsManager(registry);
		execute = vi.spyOn(commands, 'execute').mockResolvedValue(true);
		editor = { current: new State<GwEditorApi | undefined>(undefined) };
		editing = true;

		class TestApp extends LitElement {
			readonly keybindings = new GwKeybindingsController(this, registry, commands, editor);
		}
		customElements.define(uniqueTag(), TestApp);
		const app = await mount(new TestApp());
		engine = document.createElement('div');
		outside = document.createElement('button');
		app.append(engine, outside);
	});

	afterEach(unmountAll);

	const connect = () => editor.current.set({ element: engine, isEditing: () => editing } as unknown as GwEditorApi);

	const press = (target: HTMLElement, init: KeyboardEventInit & { key: string }) => {
		const event = new KeyboardEvent('keydown', { bubbles: true, composed: true, cancelable: true, ...init });
		target.dispatchEvent(event);
		return event;
	};

	it('matches a key press from the editor while it is in edit mode', () => {
		registry.register(scoped('Tab', 'Tab', 'Indent'));
		connect();
		const event = press(engine, { key: 'Tab' });
		expect(execute).toHaveBeenCalledWith('Indent', engine);
		expect(event.defaultPrevented).toBe(true);
	});

	it('does not match a key press from outside the editor', () => {
		registry.register(scoped('Tab', 'Tab', 'Indent'));
		connect();
		const event = press(outside, { key: 'Tab' });
		expect(execute).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(false);
	});

	it('does not match after the editor left edit mode', () => {
		registry.register(scoped('Tab', 'Tab', 'Indent'));
		connect();
		editing = false;
		const event = press(engine, { key: 'Tab' });
		expect(execute).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(false);
	});

	it('does not match while there is no editor', () => {
		registry.register(scoped('Tab', 'Tab', 'Indent'));
		press(engine, { key: 'Tab' });
		expect(execute).not.toHaveBeenCalled();
	});

	it('falls back to an unscoped binding when the scoped one does not apply', () => {
		registry.register(scoped('Scoped', 'Ctrl+B', 'Scoped.Cmd', 5));
		registry.register(binding('Global', 'Ctrl+B', 'Global.Cmd', 1));
		connect();
		press(outside, { key: 'b', ctrlKey: true });
		expect(execute).toHaveBeenCalledWith('Global.Cmd', outside);
	});

	it('lets a scoped binding of a higher weight win inside the editor', () => {
		registry.register(scoped('Scoped', 'Ctrl+B', 'Scoped.Cmd', 5));
		registry.register(binding('Global', 'Ctrl+B', 'Global.Cmd', 1));
		connect();
		press(engine, { key: 'b', ctrlKey: true });
		expect(execute).toHaveBeenCalledWith('Scoped.Cmd', engine);
	});
});
