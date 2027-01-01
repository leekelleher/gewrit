import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { observeActive } from '../conditions/conditions.ts';
import { createGwContext } from '../context/context.ts';
import type { GwHostArgs, GwKeybindingManifest } from '../extension-registry/manifest-types.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';
import type { GwCommandsManager } from './commands.ts';

const IS_MAC = /mac|iphone|ipad/i.test(navigator.platform);

/** Keys that only hold a modifier. They are never a shortcut, and they do not end a chord that waits. */
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

/**
 * Does a key event match a step such as `Mod+B` or `Mod+Shift+H`?
 * Modifiers: `Mod` (Cmd on macOS, Ctrl elsewhere), `Ctrl`, `Alt`, `Shift`, `Meta`. The key matches `event.key`, ignoring
 * case. `Space` names the space bar. The event must hold exactly the modifiers in the spec.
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
		event.key.toLowerCase() === (key === 'space' ? ' ' : key) &&
		event.ctrlKey === wanted.ctrl &&
		event.metaKey === wanted.meta &&
		event.altKey === wanted.alt &&
		event.shiftKey === wanted.shift
	);
}

/** A step as the user knows it: `Mod` becomes the key of the platform, and `ArrowLeft` becomes `Left`. */
export function describeStep(step: string, isMac = IS_MAC): string {
	return step.replace(/\bmod\b/i, isMac ? 'Cmd' : 'Ctrl').replace(/\barrow(?=up|down|left|right)/i, '');
}

/** The key of a keybinding, one or two steps, as the user knows it: `Mod+K U` becomes `Ctrl+K U`. */
export function describeKey(key: string, isMac = IS_MAC): string {
	return key
		.split(' ')
		.map((step) => describeStep(step, isMac))
		.join(' ');
}

/** The first keybinding of a command, as the user knows it (`Ctrl+K U`). Empty when the command has none. */
export function shortcutOf(bindings: readonly GwKeybindingManifest[], command: string, isMac = IS_MAC): string {
	const binding = bindings.find((candidate) => candidate.meta.command === command);
	return binding ? describeKey(binding.meta.key, isMac) : '';
}

/** What the app tells about the keybindings. */
export interface GwKeybindingsApi {
	/** The first step of the chord that waits for its second step, such as `Ctrl+K`. `undefined` when none does. */
	readonly pending: Observable<string | undefined>;
}

export const GW_KEYBINDINGS_CONTEXT = createGwContext<GwKeybindingsApi>('Gw.Context.Keybindings');

/** A keybinding, parsed once: its command, and its one or two steps. */
interface ParsedBinding {
	readonly command: string;
	readonly steps: readonly string[];
}

/** A chord that has its first step pressed: the commands it may run, by the second step. */
interface PendingChord {
	readonly candidates: readonly { readonly command: string; readonly step: string }[];
}

/**
 * Runs the `keybinding` extensions. While the host is connected it listens for key presses on the page: those from
 * inside the host, and those with nothing focused (the target is the body). The matching binding with the highest
 * weight wins. Its command is invoked by the focused element, or by `fallbackHost` when nothing has the focus.
 * A binding of two steps (`Mod+K Mod+S`) is a chord: its first step waits for the second. `pending` says
 * which first step waits, so the app can show it. Any key that does not finish the chord ends it.
 */
export class GwKeybindingsController implements ReactiveController, GwKeybindingsApi {
	readonly #host: ReactiveControllerHost & HTMLElement;
	readonly #registry: GwExtensionRegistry;
	readonly #commands: GwCommandsManager;
	readonly #ctx: GwHostArgs;
	readonly #fallbackHost: () => HTMLElement;
	readonly #pending = new State<string | undefined>(undefined);
	readonly #warned = new Set<string>();
	#chord?: PendingChord;
	#bindings: readonly ParsedBinding[] = [];
	#stop?: Unsubscribe;

	/**
	 * `ctx` is what the conditions of the bindings receive. `fallbackHost` gives the host of a command when nothing has
	 * the focus. It must sit inside the app, because a context provider ignores requests from its own element.
	 */
	constructor(
		host: ReactiveControllerHost & HTMLElement,
		registry: GwExtensionRegistry,
		commands: GwCommandsManager,
		ctx: GwHostArgs,
		fallbackHost: () => HTMLElement,
	) {
		this.#host = host;
		this.#registry = registry;
		this.#commands = commands;
		this.#ctx = ctx;
		this.#fallbackHost = fallbackHost;
		host.addController(this);
	}

	get pending(): State<string | undefined> {
		return this.#pending;
	}

	hostConnected(): void {
		this.#stop = observeActive<GwKeybindingManifest>(this.#registry, 'keybinding', this.#ctx).subscribe((bindings) => {
			// Parse once per change, not once per key press. A binding without a usable key is dropped.
			this.#bindings = bindings.flatMap((manifest) => {
				const steps = this.#stepsOf(manifest);
				return steps.length > 0 ? [{ command: manifest.meta.command, steps }] : [];
			});
		});
		document.addEventListener('keydown', this.#onKeydown);
	}

	hostDisconnected(): void {
		document.removeEventListener('keydown', this.#onKeydown);
		this.#stop?.();
		this.#stop = undefined;
		this.#clear();
	}

	/** The steps of a key spec: one, or two for a chord. A spec with any other number of steps has none. */
	#stepsOf(manifest: GwKeybindingManifest): readonly string[] {
		const key = manifest.meta?.key;
		if (typeof key !== 'string') return [];
		const steps = key.split(/\s+/).filter(Boolean);
		if (steps.length <= 2) return steps;
		if (!this.#warned.has(manifest.alias)) {
			this.#warned.add(manifest.alias);
			console.warn(`The keybinding "${manifest.alias}" has more than two steps. It is ignored.`);
		}
		return [];
	}

	#clear(): void {
		this.#chord = undefined;
		this.#pending.set(undefined);
	}

	readonly #onKeydown = (event: KeyboardEvent): void => {
		// Something closer to the key press (such as an editor) already handled it, or an input method is composing.
		if (event.defaultPrevented || event.isComposing) return;
		// A modifier on its own is the start of a shortcut. It does not end a chord that waits.
		if (MODIFIER_KEYS.has(event.key)) return;
		// Leave the keys of anything else on the page alone. With nothing focused, the target is the body.
		const path = event.composedPath();
		const target = path[0] as HTMLElement;
		const unfocused = target === document.body || target === document.documentElement;
		if (!unfocused && !path.includes(this.#host)) return;
		const host = unfocused ? this.#fallbackHost() : target;

		const chord = this.#chord;
		if (chord) {
			// The second step. A key that does not finish the chord ends it, and the browser does not get it.
			this.#clear();
			event.preventDefault();
			const done = chord.candidates.find((candidate) => matchesKey(event, candidate.step));
			if (done) void this.#commands.execute(done.command, host);
			return;
		}

		// A chord that starts with this key wins over a single binding on the same key.
		const starts = this.#bindings.filter(({ steps: [first, second] }) => first && second && matchesKey(event, first));
		if (starts.length > 0) {
			event.preventDefault();
			this.#chord = {
				candidates: starts.map(({ command, steps: [, second] }) => ({ command, step: second! })),
			};
			this.#pending.set(describeStep(starts[0]!.steps[0]!));
			return;
		}

		const single = this.#bindings.find(({ steps }) => steps.length === 1 && matchesKey(event, steps[0]!));
		if (!single) return;
		// Stop the browser's own shortcut. A command that is not available is skipped by `execute()`.
		event.preventDefault();
		void this.#commands.execute(single.command, host);
	};
}
