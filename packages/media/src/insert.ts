import { applyEdit } from '@gewrit/core';
import type { GwTextInputApi } from '@gewrit/core';

/** Front matter is at the very start, between two lines of `---`. The group is what is between them. */
const FRONT_MATTER = /^---\r?\n([\s\S]*?\r?\n)??---(?=\r?\n|$)/;

/** Is `position` between the two `---` lines of the front matter? */
function inFrontMatter(text: string, position: number): boolean {
	const block = FRONT_MATTER.exec(text)?.[0];
	// After the first line, and before the last `---`.
	return !!block && position > block.indexOf('\n') && position <= block.length - 3;
}

/**
 * Put images at the selection, in one undo step. In the front matter that is their URL, and elsewhere a Markdown image:
 * a selected text becomes its alt text, and else the caret goes where the alt text belongs. Several images go on lines
 * of their own.
 */
export function insertImages(input: GwTextInputApi, urls: string[]): void {
	const { start, end } = input.getSelection();
	const text = input.getText();
	const path = inFrontMatter(text, start);
	const alt = !path && urls.length === 1 ? text.slice(start, end) : '';
	const insert = urls.map((url) => (path ? url : `![${alt}](${url})`)).join('\n');
	const caret = !path && urls.length === 1 && !alt ? start + 2 : start + insert.length;
	applyEdit(input, { from: start, to: end, insert, selection: { start: caret, end: caret } });
}
