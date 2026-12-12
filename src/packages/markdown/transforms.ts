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

import type { GwEditorSelection } from '@gewrit/core';

/** Replace `text.slice(from, to)` with `insert`, then select `selection`. */
export interface TextEdit {
	from: number;
	to: number;
	insert: string;
	selection: GwEditorSelection;
}

/** The indent step: two spaces. */
export const INDENT = '  ';

function lineStart(text: string, position: number): number {
	return text.lastIndexOf('\n', position - 1) + 1;
}

/**
 * Wrap the selection in `wrapper` (`**` for bold). When the selection is already wrapped, take the wrapper off.
 * The selection stays on the same text.
 */
export function toggleWrap(text: string, { start, end }: GwEditorSelection, wrapper: string): TextEdit {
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

/** Insert one indent step at the start of the line of the selection. The selection moves with the text. */
export function indentLine(text: string, { start, end }: GwEditorSelection): TextEdit {
	const from = lineStart(text, start);
	return { from, to: from, insert: INDENT, selection: { start: start + INDENT.length, end: end + INDENT.length } };
}

/** Take up to one indent step of spaces off the start of the line of the selection. `undefined` when there is none. */
export function unindentLine(text: string, { start, end }: GwEditorSelection): TextEdit | undefined {
	const from = lineStart(text, start);
	const removed = /^ {1,2}/.exec(text.slice(from, from + INDENT.length))?.[0].length ?? 0;
	if (removed === 0) return undefined;
	return {
		from,
		to: from + removed,
		insert: '',
		selection: { start: Math.max(start - removed, from), end: Math.max(end - removed, from) },
	};
}

/** Put one indent step at the start of the selection (Tab). A selected text stays where it is. */
export function insertTab(_text: string, { start }: GwEditorSelection): TextEdit {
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
 */
export function newLine(text: string, { start, end }: GwEditorSelection): TextEdit {
	const before = text.slice(lineStart(text, start), start);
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
