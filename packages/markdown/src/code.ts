// Markdown code. Pure, as the transforms are: text and a selection in, an edit out.
import type { GwTextInputSelection } from '@gewrit/core';
import { toggleWrap } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

const FENCE = '```';

/** A line that opens a fence can name a language. A line that closes one cannot. */
const OPENING = /^\s*```[\w+-]*\s*$/;
const CLOSING = /^\s*```\s*$/;

/** Is the last of these lines the opening line of a fence? An odd number of fence lines leaves one open. */
function opens(lines: string[]): boolean {
	return OPENING.test(lines.at(-1) ?? '') && lines.filter((line) => /^\s*```/.test(line)).length % 2 === 1;
}

/**
 * Format the selection as code, or take that off. Text on one line gets backticks. Several lines, or a caret on an
 * empty line, get a fence around whole lines, with the indent of the first line.
 */
export function toggleCode(text: string, { start, end }: GwTextInputSelection): TextEdit {
	// A selection that ends with a line break does not touch the line after it.
	const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
	const next = text.indexOf('\n', last);
	const to = next === -1 ? text.length : next;
	// At position 0 there is no line break to look for: `lastIndexOf` would take -1 for 0.
	const lineFrom = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
	const content = text.slice(lineFrom, to);
	const blank = start === end && content.trim() === '';
	if (!blank && !text.slice(start, last).includes('\n')) return toggleWrap(text, { start, end: last }, '`');

	const select = (at: number) => ({ start: blank ? at + content.length : at, end: at + content.length });
	const before = text.slice(0, lineFrom).split('\n').slice(0, -1);
	const after = text.slice(to + 1).split('\n')[0]!;
	if (opens(before) && to < text.length && CLOSING.test(after)) {
		const outer = lineFrom - before.at(-1)!.length - 1;
		return {
			from: outer,
			to: to + 1 + after.length,
			insert: content,
			selection: select(outer),
		};
	}

	const indent = /^[ \t]*/.exec(content)![0];
	const open = `${indent}${FENCE}\n`;
	const moved = { start: start + open.length, end: last + open.length };
	return {
		from: lineFrom,
		to,
		insert: `${open}${content}\n${indent}${FENCE}`,
		// A selection over several lines grows to the lines.
		selection: blank ? moved : select(lineFrom + open.length),
	};
}
