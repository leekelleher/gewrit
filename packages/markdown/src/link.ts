// Markdown links. Pure, as the transforms are: text and a selection in, an edit out.
import type { GwTextInputSelection } from '@gewrit/core';
import type { TextEdit } from './transforms.ts';

/** One web address, and nothing else. */
const URL_ONLY = /^https?:\/\/\S+$/i;

/** Front matter is at the very start, between two lines of `---`. */
const FRONT_MATTER = /^---\r?\n([\s\S]*?\r?\n)??---(?=\r?\n|$)/;

/** Is `position` between the two `---` lines of the front matter? */
function inFrontMatter(text: string, position: number): boolean {
	const block = FRONT_MATTER.exec(text)?.[0];
	// After the first line, and before the last `---`.
	return !!block && position > block.indexOf('\n') && position <= block.length - 3;
}

function edit(from: number, to: number, insert: string, caret: number): TextEdit {
	return { from, to, insert, selection: { start: caret, end: caret } };
}

/**
 * Make a link of the selection. A selected URL is the address, and other text is the link text. The caret goes where
 * something is still missing.
 */
export function insertLink(text: string, { start, end }: GwTextInputSelection): TextEdit {
	const selected = text.slice(start, end);
	if (URL_ONLY.test(selected)) return edit(start, end, `[](${selected})`, start + 1);
	// After `[`, or after `[text](`.
	const caret = start + (selected ? selected.length + 3 : 1);
	return edit(start, end, `[${selected}]()`, caret);
}

/**
 * A URL that is pasted over a selected text makes that text a link. `undefined` for a normal paste: also over a URL
 * or the address of a link, so that a paste can replace it, over several lines, and in the front matter.
 */
export function pasteLink(text: string, { start, end }: GwTextInputSelection, pasted: string): TextEdit | undefined {
	const url = pasted.trim();
	const selected = text.slice(start, end);
	if (!selected || !URL_ONLY.test(url) || URL_ONLY.test(selected) || selected.includes('\n')) return undefined;
	if (text.slice(0, start).endsWith('](') || inFrontMatter(text, start)) return undefined;
	const insert = `[${selected}](${url})`;
	return edit(start, end, insert, start + insert.length);
}
