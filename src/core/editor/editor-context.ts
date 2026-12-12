import { createGwContext } from '../context/context.ts';
import type { Observable } from '../state/observable.ts';
import type { State } from '../state/state.ts';

/** A selection as character offsets into the text. `start === end` is a caret. */
export interface GwEditorSelection {
	start: number;
	end: number;
}

/**
 * What every editor engine offers, whatever it is built on (a textarea, CodeMirror, …).
 * Commands and other extensions use this contract, never the engine itself.
 */
export interface GwEditorApi {
	/** The text, as it changes. */
	readonly text: Observable<string>;
	getText(): string;
	setText(text: string): void;
	getSelection(): GwEditorSelection;
	/** Replace the selection with `text`, and put the caret after it. The browser's undo stack keeps it. */
	replaceSelection(text: string): void;
	focus(): void;
}

/**
 * Holds the active editor. The editor lives in the main region, but commands run from the toolbar and from keys,
 * so the app provides this holder. An engine sets `current` when it connects, and clears it when it disconnects.
 * Read it with `consumeOnce(host, GW_EDITOR_CONTEXT).current.get()`: it is `undefined` while there is no editor.
 */
export interface GwEditorContext {
	readonly current: State<GwEditorApi | undefined>;
}

export const GW_EDITOR_CONTEXT = createGwContext<GwEditorContext>('Gw.Context.Editor');
