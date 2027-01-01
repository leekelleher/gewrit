import { describe, expect, it } from 'vitest';
import { toggleCode } from './code.ts';

/** `|` marks the caret, or both ends of a selection. */
function press(marked: string): string {
	const [before, selected, after] = marked.split('|');
	const start = before!.length;
	const source = marked.replaceAll('|', '');
	const { from, to, insert, selection } = toggleCode(source, {
		start,
		end: after === undefined ? start : start + selected!.length,
	});
	const text = source.slice(0, from) + insert + source.slice(to);
	const caret = selection.start === selection.end ? '|' : `|${text.slice(selection.start, selection.end)}|`;
	return text.slice(0, selection.start) + caret + text.slice(selection.end);
}

describe('toggleCode', () => {
	it.each([
		['a |word| here', 'a `|word|` here'],
		['a | here', 'a `|` here'],
		['|', '```\n|\n```'],
		['a\n|\nb', 'a\n```\n|\n```\nb'],
		['  |', '  ```\n  |\n  ```'],
		['a\n|one\ntwo|\nb', 'a\n```\n|one\ntwo|\n```\nb'],
		['  |one\n  two|', '  ```\n|  one\n  two|\n  ```'],
	])('formats %j, and takes it off again', (before, after) => {
		expect(press(before)).toBe(after);
		// The indent of the first line is part of the lines, which are selected as a whole.
		expect(press(after)).toBe(before.replace('  |one', '|  one'));
	});

	it('grows a selection over several lines to whole lines', () => {
		expect(press('o|ne\ntw|o')).toBe('```\n|one\ntwo|\n```');
	});

	it('keeps a selection that ends with a line break on its line', () => {
		expect(press('|word\n|next')).toBe('`|word|`\nnext');
	});

	it('takes off a fence that names a language', () => {
		expect(press('```js\n|a()\nb()|\n```')).toBe('|a()\nb()|');
	});

	it('does not take an empty line between two code blocks for the inside of one', () => {
		expect(press('```\na\n```\n|\n```\nb\n```')).toBe('```\na\n```\n```\n|\n```\n```\nb\n```');
	});
});
