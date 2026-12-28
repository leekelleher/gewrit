import { createGwContext } from '../context/context.ts';
import type { Observable } from '../state/observable.ts';
import type { State } from '../state/state.ts';

/** A selection as character offsets into the text. `start === end` is a caret. */
export interface GwTextInputSelection {
	start: number;
	end: number;
}

/**
 * What every editor engine offers, whatever it is built on (a textarea, CodeMirror, …).
 * Commands and other extensions use this contract, never the engine itself.
 */
export interface GwTextInputApi {
	/** The text, as it changes. */
	readonly text: Observable<string>;
	getText(): string;
	setText(text: string): void;
	getSelection(): GwTextInputSelection;
	/** Select a range. `start === end` puts the caret there. */
	setSelection(start: number, end: number): void;
	/** Replace the selection with `text`, and put the caret after it. The browser's undo stack keeps it. */
	replaceSelection(text: string): void;
	focus(): void;
	/** The element of the engine. `Gw.Condition.TextInputFocused` is true while the focus is inside it. */
	readonly element: HTMLElement;
	/**
	 * Is Tab meant for the text? An engine that uses Tab to indent says `false` after the user presses Escape,
	 * so that Tab moves the focus on and the editor is not a keyboard trap. Any other key or a click says `true` again.
	 */
	readonly editing: Observable<boolean>;
}

/**
 * Holds the focused text input. It lives in a workspace, but commands run from the command palette, the toolbar and keys,
 * so the app provides this holder. An engine sets `current` when it connects, and clears it when it disconnects.
 * Read it with `consumeOnce(host, GW_TEXT_INPUT_CONTEXT).current.get()`: it is `undefined` while there is none.
 *
 * While `readOnly` is true, an engine takes no changes from the user or from `replaceSelection()`. `setText()` still
 * works. The app says so while it boots: nothing keeps a draft of the text until then.
 */
export interface GwTextInputContext {
	readonly current: State<GwTextInputApi | undefined>;
	readonly readOnly?: Observable<boolean>;
}

export const GW_TEXT_INPUT_CONTEXT = createGwContext<GwTextInputContext>('Gw.Context.TextInput');
