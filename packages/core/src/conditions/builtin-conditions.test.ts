import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GwTextInputApi, GwTextInputContext } from '../text-input/text-input-context.ts';
import type { GwHostArgs, GwConditionArgs } from '../extension-registry/manifest-types.ts';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GwSettingsManager } from '../settings/settings.ts';
import { State } from '../state/state.ts';
import editorFocused from './text-input-focused.condition.ts';
import settingCondition from './setting.condition.ts';
import textInputAvailable from './text-input-available.condition.ts';

function context(provided: unknown, config: Record<string, unknown> = {}): GwConditionArgs {
	return {
		host: document.body,
		consume: (() => provided) as GwHostArgs['consume'],
		config: { alias: 'Test', ...config },
	};
}

describe('Gw.Condition.TextInputAvailable', () => {
	it('is true while there is a text input', () => {
		const holder = { current: new State<GwTextInputApi | undefined>(undefined) };
		const seen: boolean[] = [];
		const stop = textInputAvailable(context(holder)).subscribe((value) => seen.push(value));
		holder.current.set({} as GwTextInputApi);
		holder.current.set(undefined);
		stop();
		expect(seen).toEqual([false, true, false]);
	});
});

describe('Gw.Condition.TextInputFocused', () => {
	let holder: GwTextInputContext;
	let editing: State<boolean>;
	let engine: HTMLElement;
	let inside: HTMLInputElement;
	let outside: HTMLInputElement;
	let editor: GwTextInputApi;

	beforeEach(() => {
		holder = { current: new State<GwTextInputApi | undefined>(undefined) };
		editing = new State(true);
		// The focus is inside a shadow root, like the textarea of the built-in engine.
		engine = document.createElement('div');
		inside = document.createElement('input');
		engine.attachShadow({ mode: 'open' }).append(inside);
		outside = document.createElement('input');
		document.body.append(engine, outside);
		editor = { element: engine, editing } as unknown as GwTextInputApi;
	});

	afterEach(() => {
		engine.remove();
		outside.remove();
	});

	const observe = () => {
		const condition = editorFocused(context(holder));
		const seen: boolean[] = [];
		const stop = condition.subscribe((value) => seen.push(value));
		return { condition, seen, stop };
	};

	it('is false while there is no editor', () => {
		holder.current.set(undefined);
		inside.focus();
		expect(editorFocused(context(holder)).get()).toBe(false);
	});

	it('is true while the focus is inside the editor, even inside its shadow root', () => {
		holder.current.set(editor);
		inside.focus();
		expect(editorFocused(context(holder)).get()).toBe(true);
	});

	it('is false while the focus is elsewhere, or nowhere', () => {
		holder.current.set(editor);
		outside.focus();
		expect(editorFocused(context(holder)).get()).toBe(false);
		outside.blur();
		expect(editorFocused(context(holder)).get()).toBe(false);
	});

	it('is false while the editor is not in edit mode', () => {
		holder.current.set(editor);
		inside.focus();
		editing.set(false);
		expect(editorFocused(context(holder)).get()).toBe(false);
	});

	it('follows the focus', () => {
		holder.current.set(editor);
		const { seen, stop } = observe();
		inside.focus();
		outside.focus();
		inside.focus();
		stop();
		expect(seen.at(0)).toBe(false);
		expect(seen.at(-1)).toBe(true);
		expect(seen).toContain(false);
	});

	it('follows the edit mode of the editor', () => {
		holder.current.set(editor);
		inside.focus();
		const { seen, stop } = observe();
		editing.set(false);
		editing.set(true);
		stop();
		expect(seen).toEqual([true, false, true]);
	});

	it('follows the active editor, and ignores the edit mode of one that left', () => {
		inside.focus();
		const { condition, seen, stop } = observe();
		holder.current.set(editor);
		expect(condition.get()).toBe(true);
		holder.current.set(undefined);
		editing.set(false);
		stop();
		expect(seen).toEqual([false, true, false]);
	});

	it('stops following when the subscriber leaves', () => {
		holder.current.set(editor);
		const { seen, stop } = observe();
		stop();
		inside.focus();
		editing.set(false);
		holder.current.set(undefined);
		expect(seen).toEqual([false]);
	});
});

describe('Gw.Condition.Setting', () => {
	let settings: GwSettingsManager;

	beforeEach(() => {
		const registry = new GwExtensionRegistry();
		registry.register({
			type: 'setting',
			alias: 'Test.Setting',
			name: 'Setting',
			meta: { key: 'test.shout', valueType: 'boolean', default: false, scope: 'user' },
		});
		settings = new GwSettingsManager(registry, { getItem: () => null, setItem: () => {} });
	});

	it('is true while the setting has the value', () => {
		const condition = settingCondition(context(settings, { key: 'test.shout', value: true }));
		const seen: boolean[] = [];
		const stop = condition.subscribe((value) => seen.push(value));
		settings.set('test.shout', true);
		settings.set('test.shout', false);
		stop();
		expect(seen).toEqual([false, true, false]);
	});

	it('is true for the default value', () => {
		const condition = settingCondition(context(settings, { key: 'test.shout', value: false }));
		expect(condition.get()).toBe(true);
	});

	it('throws for a setting that does not exist, so that the condition stays false', () => {
		const condition = settingCondition(context(settings, { key: 'test.missing', value: true }));
		expect(() => condition.subscribe(() => {})).toThrow('There is no setting "test.missing"');
	});
});
