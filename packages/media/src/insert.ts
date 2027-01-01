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

/** A Markdown image. */
const IMAGE = /!\[[^\]\n]*\]\([^)\n]*\)/g;

/** Where the image ends that `position` is inside of, if any. */
function endOfImageAround(text: string, position: number): number | undefined {
	for (const { index, 0: image } of text.matchAll(IMAGE)) {
		if (position > index && position < index + image.length) return index + image.length;
	}
	return undefined;
}

/**
 * Put images at the selection, in one undo step. In the front matter that is their URL, and elsewhere a Markdown image:
 * a selected text becomes its alt text, and else the caret goes where the alt text belongs. Several images go on lines
 * of their own. An image never goes inside another one, such as in the alt text where an insert leaves the caret: it
 * goes on the line after that one. Returns how many of the images have no alt text yet.
 */
export function insertImages(input: GwTextInputApi, urls: string[]): number {
	let { start, end } = input.getSelection();
	const text = input.getText();
	const path = inFrontMatter(text, start);
	const after = path ? undefined : endOfImageAround(text, start);
	if (after !== undefined) start = end = after;
	const line = after === undefined ? '' : '\n';
	const alt = !path && urls.length === 1 ? text.slice(start, end) : '';
	const insert = line + urls.map((url) => (path ? url : `![${alt}](${url})`)).join('\n');
	const caret = !path && urls.length === 1 && !alt ? start + line.length + 2 : start + insert.length;
	applyEdit(input, { from: start, to: end, insert, selection: { start: caret, end: caret } });
	return path || alt ? 0 : urls.length;
}
