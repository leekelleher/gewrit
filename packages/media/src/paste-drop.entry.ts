import { GW_TEXT_INPUT_CONTEXT, stay } from '@gewrit/core';
import type { GwEntryPointApi, GwHostArgs, GwTextInputApi } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import { insertImages } from './insert.ts';
import { GW_MEDIA_CONTEXT } from './token.ts';

/** Counts the texts that the document manager put in place. Without the documents package, there is only one. */
function loaded(consume: GwHostArgs['consume']): number {
	try {
		return consume(GW_DOCUMENT_CONTEXT).loaded.get();
	} catch {
		return 0;
	}
}

/** Images that are pasted or dropped on the text are uploaded, and then put at the caret. */
const entry: GwEntryPointApi = {
	onInit({ consume }) {
		const holder = consume(GW_TEXT_INPUT_CONTEXT);

		/** The text input that the event happened in, if any. */
		const target = (event: Event): GwTextInputApi | undefined => {
			const input = holder.current.get();
			return input && event.composedPath().includes(input.element) ? input : undefined;
		};

		const add = async (input: GwTextInputApi, files: File[], pasted: boolean): Promise<void> => {
			const text = loaded(consume);
			const images = await consume(GW_MEDIA_CONTEXT).upload(files, { pasted });
			if (!images.length) return;
			const urls = images.map((image) => image.url);
			// The input is read again: the upload took a moment.
			const now = holder.current.get();
			if (!now || loaded(consume) !== text) {
				stay(input.element, { headline: '#media_not_inserted', message: urls.join(', '), color: 'warning' });
				return;
			}
			insertImages(now, urls);
			now.focus();
		};

		const paste = (event: ClipboardEvent) => {
			const input = target(event);
			const files = [...(event.clipboardData?.files ?? [])];
			// A paste that has text too, such as from a word processor, stays a text paste.
			if (!input || !files.length || event.clipboardData!.getData('text/plain')) return;
			event.preventDefault();
			void add(input, files, true);
		};

		// Everywhere in the app, so that a file that misses the text does not replace the page.
		const dragover = (event: DragEvent) => {
			if (!event.dataTransfer?.types.includes('Files')) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = target(event) ? 'copy' : 'none';
		};

		const drop = (event: DragEvent) => {
			const files = [...(event.dataTransfer?.files ?? [])];
			if (!files.length) return;
			event.preventDefault();
			const input = target(event);
			if (!input) return;
			input.focus();
			void add(input, files, false);
		};

		document.addEventListener('paste', paste, true);
		document.addEventListener('dragover', dragover, true);
		document.addEventListener('drop', drop, true);
		return () => {
			document.removeEventListener('paste', paste, true);
			document.removeEventListener('dragover', dragover, true);
			document.removeEventListener('drop', drop, true);
		};
	},
};

export default entry;
