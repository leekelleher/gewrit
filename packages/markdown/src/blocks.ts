// Markdown headings, lists and quotes. Pure, as the transforms are: text and a selection in, an edit out.
import type { GwTextInputSelection } from '@gewrit/core';
import { touchedLines } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

/** The indent of a line, and its list marker, if it has one. */
const ITEM = /^(\s*)([-*] |\d+\. )?/;

const QUOTE = /^> ?/;

/** The marker of a heading. The group is its number signs. */
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+|$)/;

/**
 * Put `lines` in place of the lines that the selection touches. A selection across lines selects them all.
 * On one line, the selection moves with the text.
 */
function replaceLines(
	text: string,
	selection: GwTextInputSelection,
	lines: (old: string[]) => string[],
): TextEdit | undefined {
	const { from, to, lines: old } = touchedLines(text, selection);
	const insert = lines(old).join('\n');
	if (insert === text.slice(from, to)) return undefined;
	const move = (position: number) => Math.max(position + insert.length - (to - from), from);
	return {
		from,
		to,
		insert,
		selection:
			old.length > 1
				? { start: from, end: from + insert.length }
				: { start: move(selection.start), end: move(selection.end) },
	};
}

/**
 * Make a list of the selected lines, or take the markers off when all of them are in a list of that kind already.
 * Blank lines get no marker, unless there is only one line.
 */
export function toggleList(
	text: string,
	selection: GwTextInputSelection,
	kind: 'ordered' | 'unordered',
): TextEdit | undefined {
	return replaceLines(text, selection, (lines) => {
		const listed = (line: string) => lines.length === 1 || line.trim() !== '';
		const has = (line: string) => {
			const marker = ITEM.exec(line)![2];
			return !!marker && /\d/.test(marker) === (kind === 'ordered');
		};
		const remove = lines.filter(listed).every(has);
		let number = 0;
		return lines.map((line) => {
			if (!listed(line)) return line;
			const marker = remove ? '' : kind === 'ordered' ? `${++number}. ` : '- ';
			return line.replace(ITEM, (_, indent: string) => indent + marker);
		});
	});
}

/** Quote the selected lines, blank ones too, or take the quote off when all of them are quoted already. */
export function toggleQuote(text: string, selection: GwTextInputSelection): TextEdit | undefined {
	return replaceLines(text, selection, (lines) => {
		const remove = lines.every((line) => QUOTE.test(line));
		return lines.map((line) => (remove ? line.replace(QUOTE, '') : QUOTE.test(line) ? line : `> ${line}`));
	});
}

/**
 * Give the selected lines the next heading level: 2, 3, 4, and then plain text. Level 1 is the title of the page, so it
 * goes to 2, and the levels below 4 go to plain. The first line that is not blank says what comes next.
 */
export function cycleHeading(text: string, selection: GwTextInputSelection): TextEdit | undefined {
	return replaceLines(text, selection, (lines) => {
		const first = lines.find((line) => line.trim() !== '') ?? '';
		const level = HEADING.exec(first)?.[1]!.length ?? 0;
		const next = level < 2 ? 2 : level < 4 ? level + 1 : 0;
		const marker = next ? `${'#'.repeat(next)} ` : '';
		return lines.map((line) => (lines.length > 1 && line.trim() === '' ? line : marker + line.replace(HEADING, '')));
	});
}
