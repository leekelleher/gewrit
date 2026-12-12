import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { GwEditorContext } from '../editor/editor-context.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { GwCommandsManager } from './commands.ts';

const IS_MAC = /mac|iphone|ipad/i.test(navigator.platform);

/**
 * Does a key event match a spec such as `Mod+B` or `Mod+Shift+H`?
 * Modifiers: `Mod` (Cmd on macOS, Ctrl elsewhere), `Ctrl`, `Alt`, `Shift`, `Meta`. The key matches `event.key`, ignoring case.
 * The event must hold exactly the modifiers in the spec.
 */
export function matchesKey(event: KeyboardEvent, spec: string, isMac = IS_MAC): boolean {
	const parts = spec.split('+').map((part) => part.trim().toLowerCase());
	const key = parts.pop();
	const wanted = { ctrl: false, meta: false, alt: false, shift: false };
	for (const modifier of parts) {
		if (modifier === 'mod') wanted[isMac ? 'meta' : 'ctrl'] = true;
		else if (Object.hasOwn(wanted, modifier)) wanted[modifier as keyof typeof wanted] = true;
		else return false;
	}
	return (
		!!key &&
		event.key.toLowerCase() === key &&
		event.ctrlKey === wanted.ctrl &&
		event.metaKey === wanted.meta &&
		event.altKey === wanted.alt &&
		event.shiftKey === wanted.shift
	);
}

/**
 * Runs the `keybinding` extensions. While the host is connected it listens for key presses inside it.
 * The matching binding with the highest weight wins. Its command runs with the focused element as host.
 */
export class GwKeybindingsController implements ReactiveController {
	readonly #host: ReactiveControllerHost & HTMLElement;
	readonly #registry: GwExtensionRegistry;
	readonly #commands: GwCommandsManager;
	readonly #editor?: GwEditorContext;

	/** `editor` is needed for bindings with `scope: 'editor'`. Without it, they never match. */
	constructor(
		host: ReactiveControllerHost & HTMLElement,
		registry: GwExtensionRegistry,
		commands: GwCommandsManager,
		editor?: GwEditorContext,
	) {
		this.#host = host;
		this.#registry = registry;
		this.#commands = commands;
		this.#editor = editor;
		host.addController(this);
	}

	hostConnected(): void {
		this.#host.addEventListener('keydown', this.#onKeydown);
	}

	hostDisconnected(): void {
		this.#host.removeEventListener('keydown', this.#onKeydown);
	}

	readonly #onKeydown = (event: KeyboardEvent): void => {
		// Something closer to the key press (such as an editor) already handled it, or an input method is composing.
		if (event.defaultPrevented || event.isComposing) return;
		// Only a scoped binding needs to know where the key press came from.
		const inEditor = (): boolean => {
			const editor = this.#editor?.current.get();
			return !!editor && editor.isEditing() && event.composedPath().includes(editor.element);
		};
		const binding = this.#registry
			.byType('keybinding')
			.get()
			.find(
				(manifest) =>
					typeof manifest.meta?.key === 'string' &&
					(manifest.meta.scope !== 'editor' || inEditor()) &&
					matchesKey(event, manifest.meta.key),
			);
		if (!binding) return;
		// Stop the browser's own shortcut. A disabled command is skipped by `execute()`.
		event.preventDefault();
		void this.#commands.execute(binding.meta.command, event.composedPath()[0] as HTMLElement);
	};
}
