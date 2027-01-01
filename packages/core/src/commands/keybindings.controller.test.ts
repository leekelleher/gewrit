import { LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwCommandsManager } from './commands.ts';
import {
	describeKey,
	describeStep,
	GwKeybindingsController,
	matchesKey,
	shortcutOf,
} from './keybindings.controller.ts';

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

	it('names the space bar Space', () => {
		expect(matchesKey(key({ key: ' ', ctrlKey: true }), 'Ctrl+Space', false)).toBe(true);
		expect(matchesKey(key({ key: 'x', ctrlKey: true }), 'Ctrl+Space', false)).toBe(false);
	});

	it('rejects an unknown modifier or an empty key', () => {
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Super+B')).toBe(false);
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'constructor+B')).toBe(false);
		expect(matchesKey(key({ key: 'b', ctrlKey: true }), 'Ctrl+')).toBe(false);
	});
});

describe('describeStep', () => {
	it('names Mod after the platform', () => {
		expect(describeStep('Mod+K', false)).toBe('Ctrl+K');
		expect(describeStep('Mod+Shift+K', true)).toBe('Cmd+Shift+K');
		expect(describeStep('Alt+K', true)).toBe('Alt+K');
	});
});

const binding = (alias: string, keySpec: string, command: string, weight?: number): GwKeybindingManifest => ({
	type: 'keybinding',
	alias,
	name: alias,
	weight,
	meta: { key: keySpec, command },
});

describe('describeKey', () => {
	it('names Mod after the platform in each step', () => {
		expect(describeKey('Mod+K Mod+S', false)).toBe('Ctrl+K Ctrl+S');
		expect(describeKey('Mod+K U', true)).toBe('Cmd+K U');
		expect(describeKey('F2')).toBe('F2');
	});

	it('names an arrow key by its direction', () => {
		expect(describeKey('Mod+K ArrowRight', false)).toBe('Ctrl+K Right');
		expect(describeKey('ArrowLeft')).toBe('Left');
	});
});

describe('shortcutOf', () => {
	const bindings = [binding('A', 'Mod+B', 'Bold'), binding('B', 'Mod+K U', 'Uuid'), binding('C', 'F2', 'Bold')];

	it('describes the first keybinding of a command, step by step', () => {
		expect(shortcutOf(bindings, 'Bold', false)).toBe('Ctrl+B');
		expect(shortcutOf(bindings, 'Uuid', true)).toBe('Cmd+K U');
	});

	it('is empty for a command without a keybinding', () => {
		expect(shortcutOf(bindings, 'Nothing')).toBe('');
		expect(shortcutOf([], 'Bold')).toBe('');
	});

	it('uses the platform of the page by default', () => {
		expect(shortcutOf(bindings, 'Uuid')).toMatch(/^(Ctrl|Cmd)\+K U$/);
	});
});

describe('GwKeybindingsController', () => {
	let registry: GwExtensionRegistry;
	let commands: GwCommandsManager;
	let execute: ReturnType<typeof vi.spyOn>;
	let app: TestApp;
	let child: HTMLElement;
	let flag: State<boolean>;

	class TestApp extends LitElement {
		/** What a command runs with when nothing has the focus. */
		readonly fallback = document.createElement('div');
		readonly keybindings = new GwKeybindingsController(
			this,
			registry,
			commands,
			{
				host: this,
				consume: () => {
					throw new Error('Nothing is provided in this test.');
				},
			},
			() => this.fallback,
		);
	}

	customElements.define(uniqueTag(), TestApp);

	beforeEach(async () => {
		registry = new GwExtensionRegistry();
		commands = new GwCommandsManager(registry);
		execute = vi.spyOn(commands, 'execute').mockResolvedValue(true);
		flag = new State(true);
		registry.register({
			type: 'condition',
			alias: 'Test.Flag',
			name: 'Flag',
			api: async () => ({ default: () => flag }),
		});
		app = await mount(new TestApp());
		child = document.createElement('button');
		app.append(child);
	});

	afterEach(() => {
		unmountAll();
		vi.restoreAllMocks();
	});

	const press = (init: KeyboardEventInit & { key: string }, target: EventTarget = child) => {
		const event = new KeyboardEvent('keydown', { bubbles: true, composed: true, cancelable: true, ...init });
		target.dispatchEvent(event);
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

	it('ignores a modifier key on its own', () => {
		registry.register(binding('Kb', 'Shift', 'Cmd'));
		press({ key: 'Shift', shiftKey: true });
		expect(execute).not.toHaveBeenCalled();
	});

	describe('with nothing focused', () => {
		it('runs the command with the fallback host when the key press comes from the body', () => {
			registry.register(binding('Kb', 'Ctrl+S', 'Save'));
			const event = press({ key: 's', ctrlKey: true }, document.body);
			expect(execute).toHaveBeenCalledWith('Save', app.fallback);
			expect(event.defaultPrevented).toBe(true);
		});

		it('does the same when the key press comes from the root element', () => {
			registry.register(binding('Kb', 'Ctrl+S', 'Save'));
			press({ key: 's', ctrlKey: true }, document.documentElement);
			expect(execute).toHaveBeenCalledWith('Save', app.fallback);
		});

		it('leaves a key press from another element on the page alone', () => {
			registry.register(binding('Kb', 'Ctrl+S', 'Save'));
			const input = document.createElement('input');
			document.body.append(input);
			const event = press({ key: 's', ctrlKey: true }, input);
			input.remove();
			expect(execute).not.toHaveBeenCalled();
			expect(event.defaultPrevented).toBe(false);
		});
	});

	describe('conditions', () => {
		const conditional = (alias: string, keySpec: string, command: string, weight?: number): GwKeybindingManifest => ({
			...binding(alias, keySpec, command, weight),
			conditions: [{ alias: 'Test.Flag' }],
		});

		it('matches while its conditions are true', async () => {
			registry.register(conditional('Kb', 'Tab', 'Indent'));
			await settle();
			const event = press({ key: 'Tab' });
			expect(execute).toHaveBeenCalledWith('Indent', child);
			expect(event.defaultPrevented).toBe(true);
		});

		it('does not match while a condition is false, and matches again when it turns true', async () => {
			registry.register(conditional('Kb', 'Tab', 'Indent'));
			await settle();
			flag.set(false);
			const event = press({ key: 'Tab' });
			expect(execute).not.toHaveBeenCalled();
			expect(event.defaultPrevented).toBe(false);
			flag.set(true);
			press({ key: 'Tab' });
			expect(execute).toHaveBeenCalledOnce();
		});

		it('does not match before the module of the condition has loaded', () => {
			registry.register(conditional('Kb', 'Tab', 'Indent'));
			press({ key: 'Tab' });
			expect(execute).not.toHaveBeenCalled();
		});

		it('falls back to a binding without conditions when the conditional one does not apply', async () => {
			registry.register(conditional('Conditional', 'Ctrl+B', 'Conditional.Cmd', 5));
			registry.register(binding('Global', 'Ctrl+B', 'Global.Cmd', 1));
			await settle();
			flag.set(false);
			press({ key: 'b', ctrlKey: true });
			expect(execute).toHaveBeenCalledWith('Global.Cmd', child);
		});

		it('lets a conditional binding of a higher weight win while it applies', async () => {
			registry.register(conditional('Conditional', 'Ctrl+B', 'Conditional.Cmd', 5));
			registry.register(binding('Global', 'Ctrl+B', 'Global.Cmd', 1));
			await settle();
			press({ key: 'b', ctrlKey: true });
			expect(execute).toHaveBeenCalledWith('Conditional.Cmd', child);
		});
	});

	describe('chords', () => {
		const first = /^(Ctrl|Cmd)\+K$/;
		const isMac = /mac|iphone|ipad/i.test(navigator.platform);
		const modifier = isMac ? { metaKey: true } : { ctrlKey: true };
		const pressMod = (key: string, extra: KeyboardEventInit = {}) => press({ key, ...modifier, ...extra });

		it('waits for the second step, and runs the command when it comes', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			const start = pressMod('k');
			expect(start.defaultPrevented).toBe(true);
			expect(execute).not.toHaveBeenCalled();
			expect(app.keybindings.pending.get()).toMatch(first);
			const end = pressMod('s');
			expect(end.defaultPrevented).toBe(true);
			expect(execute).toHaveBeenCalledWith('Chord.Cmd', child);
			expect(app.keybindings.pending.get()).toBeUndefined();
		});

		it('runs the command of the chord that the second step belongs to', () => {
			registry.register(binding('A', 'Mod+K Mod+A', 'A.Cmd'));
			registry.register(binding('B', 'Mod+K Mod+B', 'B.Cmd'));
			pressMod('k');
			pressMod('b');
			expect(execute).toHaveBeenCalledOnce();
			expect(execute).toHaveBeenCalledWith('B.Cmd', child);
		});

		it('ends the chord with a key that does not finish it, and keeps that key from the browser', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			pressMod('k');
			const miss = press({ key: 'x' });
			expect(miss.defaultPrevented).toBe(true);
			expect(execute).not.toHaveBeenCalled();
			expect(app.keybindings.pending.get()).toBeUndefined();
			// It is a fresh start: the second step alone does nothing.
			const alone = pressMod('s');
			expect(alone.defaultPrevented).toBe(false);
		});

		it('ends the chord with Escape', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			pressMod('k');
			press({ key: 'Escape' });
			expect(app.keybindings.pending.get()).toBeUndefined();
			pressMod('s');
			expect(execute).not.toHaveBeenCalled();
		});

		it('keeps waiting while a modifier is pressed for the second step', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			pressMod('k');
			press({ key: isMac ? 'Meta' : 'Control', ...modifier });
			expect(app.keybindings.pending.get()).toMatch(first);
			pressMod('s');
			expect(execute).toHaveBeenCalledWith('Chord.Cmd', child);
		});

		it('wins over a single binding on the same key', () => {
			registry.register(binding('Single', 'Mod+K', 'Single.Cmd', 5));
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			pressMod('k');
			expect(execute).not.toHaveBeenCalled();
			expect(app.keybindings.pending.get()).toMatch(first);
		});

		it('describes the first step as written in the manifest', () => {
			registry.register(binding('Chord', 'Alt+Shift+K Mod+S', 'Chord.Cmd'));
			press({ key: 'K', altKey: true, shiftKey: true });
			expect(app.keybindings.pending.get()).toBe('Alt+Shift+K');
		});

		it('runs the command with the fallback host when nothing has the focus', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			press({ key: 'k', ...modifier }, document.body);
			press({ key: 's', ...modifier }, document.body);
			expect(execute).toHaveBeenCalledWith('Chord.Cmd', app.fallback);
		});

		it('matches the space bar by the name Space', () => {
			registry.register(binding('Chord', 'Mod+K Space', 'Chord.Cmd'));
			pressMod('k');
			press({ key: ' ' });
			expect(execute).toHaveBeenCalledWith('Chord.Cmd', child);
		});

		it('follows the conditions of the chord', async () => {
			registry.register({ ...binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'), conditions: [{ alias: 'Test.Flag' }] });
			await settle();
			flag.set(false);
			expect(pressMod('k').defaultPrevented).toBe(false);
			expect(app.keybindings.pending.get()).toBeUndefined();
		});

		it('forgets the chord when the host disconnects', () => {
			registry.register(binding('Chord', 'Mod+K Mod+S', 'Chord.Cmd'));
			pressMod('k');
			app.remove();
			expect(app.keybindings.pending.get()).toBeUndefined();
		});

		it('ignores a keybinding of more than two steps, and warns once', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
			registry.register(binding('Long', 'Mod+K Mod+S Mod+D', 'Long.Cmd'));
			// Another change of the bindings parses the list again, and must not warn again.
			registry.register(binding('Other', 'Mod+O', 'Other.Cmd'));
			pressMod('k');
			pressMod('k');
			expect(app.keybindings.pending.get()).toBeUndefined();
			expect(execute).not.toHaveBeenCalled();
			expect(warn).toHaveBeenCalledOnce();
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Long"'));
		});
	});
});
