// The text input contract for an input or textarea, so that commands act on the field that has the focus.
import { consumeOnce, GW_TEXT_INPUT_CONTEXT, State } from '@gewrit/core';
import type { GwTextInputApi } from '@gewrit/core';

type TextInput = HTMLInputElement | HTMLTextAreaElement;

/** Publish `input`, which is inside `host`, as the text input of the field. Returns what to call on each `input` event. */
export function inputEditor(host: HTMLElement, input: TextInput): () => void {
	const text = new State(input.value);
	const changed = (): void => text.set(input.value);
	/** The input tells the element about a change that code made, as it does for typing. */
	const notify = (): void => void input.dispatchEvent(new Event('input', { bubbles: true }));
	const api: GwTextInputApi = {
		text,
		getText: () => input.value,
		setText: (value) => {
			input.value = value;
			notify();
		},
		getSelection: () => ({ start: input.selectionStart!, end: input.selectionEnd! }),
		setSelection: (start, end) => input.setSelectionRange(start, end),
		replaceSelection: (value) => {
			input.focus();
			// The browser's undo keeps it. Without that, the text is still right.
			if (document.execCommand('insertText', false, value)) return;
			input.setRangeText(value, input.selectionStart!, input.selectionEnd!, 'end');
			notify();
		},
		focus: () => input.focus(),
		element: host,
		editing: new State(true),
	};
	consumeOnce(host, GW_TEXT_INPUT_CONTEXT).current.set(api);
	return changed;
}
