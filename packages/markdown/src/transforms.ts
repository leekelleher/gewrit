// The text transforms are ported from Scratchpad's app/editor.js, which is licensed under the ISC licence:
//
//   Copyright 2017 Brenton Cleeland
//
//   Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby
//   granted, provided that the above copyright notice and this permission notice appear in all copies.
//
//   THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING
//   ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL,
//   DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
//   WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE
//   USE OR PERFORMANCE OF THIS SOFTWARE.
//
// They are pure: text and a selection in, an edit out. The editor applies the edit.

import type { GwTextInputSelection } from '@gewrit/core';

/** Replace `text.slice(from, to)` with `insert`, then select `selection`. */
export interface TextEdit {
	from: number;
	to: number;
	insert: string;
	selection: GwTextInputSelection;
}

/** The indent step: two spaces. */
const INDENT = '  ';

/** The text before the caret on a list item that has no text yet. */
const EMPTY_ITEM = /^\s*(?:[-*]|\d+\.)\s+$/;

function lineStart(text: string, position: number): number {
	return position === 0 ? 0 : text.lastIndexOf('\n', position - 1) + 1;
}

function lineEnd(text: string, position: number): number {
	const index = text.indexOf('\n', position);
	return index === -1 ? text.length : index;
}

/**
 * The lines that a selection touches. A selection that ends at the start of a line does not touch that line.
 * `from` and `to` bound the lines in the text.
 */
export function touchedLines(text: string, { start, end }: GwTextInputSelection) {
	const from = lineStart(text, start);
	const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
	const to = lineEnd(text, last);
	return { from, to, lines: text.slice(from, to).split('\n') };
}

/**
 * Wrap the selection in `wrapper` (`**` for bold). When the selection is already wrapped, take the wrapper off.
 * The selection stays on the same text.
 */
export function toggleWrap(text: string, { start, end }: GwTextInputSelection, wrapper: string): TextEdit {
	const size = wrapper.length;
	const wrapped =
		start >= size && text.slice(start - size, start) === wrapper && text.slice(end, end + size) === wrapper;
	if (wrapped) {
		return {
			from: start - size,
			to: end + size,
			insert: text.slice(start, end),
			selection: { start: start - size, end: end - size },
		};
	}
	return {
		from: start,
		to: end,
		insert: wrapper + text.slice(start, end) + wrapper,
		selection: { start: start + size, end: end + size },
	};
}

/**
 * Insert one indent step at the start of each line of the selection. A blank line stays blank, unless it is the
 * only line. The selection moves with the text.
 */
export function indentLine(text: string, selection: GwTextInputSelection): TextEdit {
	const { from, to, lines } = touchedLines(text, selection);
	const indented = lines.map((line) => (line === '' && lines.length > 1 ? line : INDENT + line));
	const count = indented.filter((line, index) => line !== lines[index]).length;
	return {
		from,
		to,
		insert: indented.join('\n'),
		selection: {
			start: selection.start + (indented[0] === lines[0] ? 0 : INDENT.length),
			end: selection.end + count * INDENT.length,
		},
	};
}

/**
 * Take up to one indent step of spaces off the start of each line of the selection. `undefined` when no line has any.
 */
export function unindentLine(text: string, selection: GwTextInputSelection): TextEdit | undefined {
	const { from, to, lines } = touchedLines(text, selection);
	const removed = lines.map((line) => /^ {1,2}/.exec(line)?.[0].length ?? 0);
	const total = removed.reduce((sum, count) => sum + count, 0);
	if (total === 0) return undefined;
	// Where the last touched line starts once the spaces are gone.
	const lastStart = from + lines.slice(0, -1).reduce((sum, line, index) => sum + line.length - removed[index]! + 1, 0);
	return {
		from,
		to,
		insert: lines.map((line, index) => line.slice(removed[index]!)).join('\n'),
		selection: {
			start: Math.max(selection.start - removed[0]!, from),
			end: Math.max(selection.end - total, lastStart),
		},
	};
}

/**
 * Tab. A selection across lines indents them. Otherwise it puts one indent step at the start of the selection,
 * and a selected text stays where it is.
 */
export function insertTab(text: string, selection: GwTextInputSelection): TextEdit {
	const { start, end } = selection;
	if (text.slice(start, end).includes('\n')) return indentLine(text, selection);
	return {
		from: start,
		to: start,
		insert: INDENT,
		selection: { start: start + INDENT.length, end: start + INDENT.length },
	};
}

/**
 * A new line (Enter). The new line keeps the indent of the line before it, and continues a list there:
 * `- ` and `* ` bullets, and numbered items (`1. ` then `2. `). The selection, if any, is replaced.
 * The text before the caret decides. A line that is blank up to the caret starts a plain new line.
 * On a list item with no text, Enter ends the list: it takes the marker off, and starts no new line.
 */
export function newLine(text: string, { start, end }: GwTextInputSelection): TextEdit {
	const from = lineStart(text, start);
	const before = text.slice(from, start);
	if (start === end && EMPTY_ITEM.test(before)) {
		const to = lineEnd(text, end);
		if (text.slice(end, to).trim() === '') return { from, to, insert: '', selection: { start: from, end: from } };
	}
	let insert = '\n';
	if (before.trim().length > 0) {
		const rest = before.trimStart();
		insert += before.slice(0, before.length - rest.length);
		const bullet = /^([-*])\s/.exec(rest);
		const numbered = /^(\d+)\.\s/.exec(rest);
		if (bullet) insert += `${bullet[1]} `;
		else if (numbered) insert += `${Number(numbered[1]) + 1}. `;
	}
	return { from: start, to: end, insert, selection: { start: start + insert.length, end: start + insert.length } };
}
