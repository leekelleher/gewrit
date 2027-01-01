import { applyEdit, GW_TEXT_INPUT_CONTEXT } from '@gewrit/core';
import type { GwEntryPointApi } from '@gewrit/core';
import { pasteLink } from './link.ts';

/** A URL that is pasted over a selected text makes a Markdown link. With Shift, as in Ctrl+Shift+V, it does not. */
const entry: GwEntryPointApi = {
	onInit({ consume }) {
		const holder = consume(GW_TEXT_INPUT_CONTEXT);
		// A paste event does not say which keys made it, so the keys are followed.
		let plain = false;

		const paste = (event: ClipboardEvent) => {
			const input = holder.current.get();
			const path = event.composedPath();
			// A one-line field holds a value, such as an address, not Markdown.
			if (plain || !input || !path.includes(input.element) || path[0] instanceof HTMLInputElement) return;
			const pasted = event.clipboardData!.getData('text/plain');
			const edit = pasteLink(input.getText(), input.getSelection(), pasted);
			if (!edit) return;
			event.preventDefault();
			applyEdit(input, edit);
		};
		// Shift+Insert is a normal paste.
		const keydown = (event: KeyboardEvent) => (plain = event.shiftKey && event.key !== 'Insert');
		const keyup = () => (plain = false);

		document.addEventListener('paste', paste, true);
		document.addEventListener('keydown', keydown, true);
		document.addEventListener('keyup', keyup, true);
		return () => {
			document.removeEventListener('paste', paste, true);
			document.removeEventListener('keydown', keydown, true);
			document.removeEventListener('keyup', keyup, true);
		};
	},
};

export default entry;
