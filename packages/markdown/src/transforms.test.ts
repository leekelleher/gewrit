import { describe, expect, it } from 'vitest';
import { indentLine, insertTab, newLine, toggleWrap, unindentLine } from './transforms.ts';
import type { TextEdit } from './transforms.ts';

/** Apply an edit to a text, as an editor does. Returns the text and the selection. */
function apply(text: string, edit: TextEdit) {
	return {
		text: text.slice(0, edit.from) + edit.insert + text.slice(edit.to),
		selection: edit.selection,
	};
}

const caret = (position: number) => ({ start: position, end: position });

describe('toggleWrap', () => {
	it('wraps the selected text, and keeps it selected', () => {
		const result = apply('a word here', toggleWrap('a word here', { start: 2, end: 6 }, '**'));
		expect(result.text).toBe('a **word** here');
		expect(result.selection).toEqual({ start: 4, end: 8 });
	});

	it('wraps nothing at a caret, and puts the caret in the middle', () => {
		const result = apply('ab', toggleWrap('ab', caret(1), '_'));
		expect(result.text).toBe('a__b');
		expect(result.selection).toEqual(caret(2));
	});

	it('takes the wrapper off, and keeps the text selected', () => {
		const result = apply('a **word** here', toggleWrap('a **word** here', { start: 4, end: 8 }, '**'));
		expect(result.text).toBe('a word here');
		expect(result.selection).toEqual({ start: 2, end: 6 });
	});

	it('does not unwrap at the start of the text', () => {
		const result = apply('word_', toggleWrap('word_', { start: 0, end: 4 }, '_'));
		expect(result.text).toBe('_word__');
	});

	it('needs the wrapper on both sides to unwrap', () => {
		const result = apply('**word', toggleWrap('**word', { start: 2, end: 6 }, '**'));
		expect(result.text).toBe('****word**');
	});
});

describe('indentLine', () => {
	it('puts two spaces at the start of the line, and moves the selection', () => {
		const result = apply('one\ntwo', indentLine('one\ntwo', { start: 5, end: 7 }));
		expect(result.text).toBe('one\n  two');
		expect(result.selection).toEqual({ start: 7, end: 9 });
	});

	it('indents the first line', () => {
		expect(apply('one', indentLine('one', caret(1))).text).toBe('  one');
	});

	it('indents the first line when it is empty', () => {
		expect(apply('\nb', indentLine('\nb', caret(0))).text).toBe('  \nb');
	});

	it('indents every line the selection touches, and grows the selection', () => {
		const text = 'a\nbb\nccc\nd';
		const result = apply(text, indentLine(text, { start: 3, end: 8 }));
		expect(result.text).toBe('a\n  bb\n  ccc\nd');
		expect(result.selection).toEqual({ start: 5, end: 12 });
	});

	it('leaves out the line where the selection ends at its start', () => {
		const text = 'a\nb\nc';
		const result = apply(text, indentLine(text, { start: 0, end: 4 }));
		expect(result.text).toBe('  a\n  b\nc');
		expect(result.selection).toEqual({ start: 2, end: 8 });
	});

	it('keeps blank lines blank when there are several lines', () => {
		const text = 'a\n\nb';
		const result = apply(text, indentLine(text, { start: 0, end: 5 }));
		expect(result.text).toBe('  a\n\n  b');
		expect(result.selection).toEqual({ start: 2, end: 9 });
	});

	it('does not move the start when the first line is blank', () => {
		const text = '\na';
		const result = apply(text, indentLine(text, { start: 0, end: 2 }));
		expect(result.text).toBe('\n  a');
		expect(result.selection).toEqual({ start: 0, end: 4 });
	});
});

describe('unindentLine', () => {
	it('takes two spaces off the start of the line, and moves the selection back', () => {
		const result = apply('one\n    two', unindentLine('one\n    two', { start: 9, end: 11 })!);
		expect(result.text).toBe('one\n  two');
		expect(result.selection).toEqual({ start: 7, end: 9 });
	});

	it('takes off a single space', () => {
		expect(apply(' one', unindentLine(' one', caret(2))!).text).toBe('one');
	});

	it('keeps the caret in the line when it was inside the removed spaces', () => {
		const result = apply('one\n  two', unindentLine('one\n  two', caret(5))!);
		expect(result.selection).toEqual(caret(4));
	});

	it('does nothing when the line does not start with a space', () => {
		expect(unindentLine('one\ntwo', caret(5))).toBeUndefined();
	});

	it('unindents every line the selection touches, and shrinks the selection', () => {
		const text = '  a\n    b\n c\nd';
		const result = apply(text, unindentLine(text, { start: 2, end: 13 })!);
		expect(result.text).toBe('a\n  b\nc\nd');
		expect(result.selection).toEqual({ start: 0, end: 8 });
	});

	it('skips a line that has no spaces', () => {
		const text = '  a\nb\n  c';
		expect(apply(text, unindentLine(text, { start: 0, end: 10 })!).text).toBe('a\nb\nc');
	});

	it('keeps the end in the last line when it was inside the removed spaces', () => {
		const text = '  a\n  b';
		const result = apply(text, unindentLine(text, { start: 0, end: 6 })!);
		expect(result.selection).toEqual({ start: 0, end: 2 });
	});

	it('leaves out the line where the selection ends at its start', () => {
		const text = '  a\n  b';
		expect(apply(text, unindentLine(text, { start: 0, end: 4 })!).text).toBe('a\n  b');
	});
});

describe('insertTab', () => {
	it('puts two spaces at the start of the selection', () => {
		const result = apply('abcd', insertTab('abcd', { start: 1, end: 3 }));
		expect(result.text).toBe('a  bcd');
		expect(result.selection).toEqual(caret(3));
	});

	it('indents the lines when the selection spans several', () => {
		const text = 'a\nb\nc';
		const result = apply(text, insertTab(text, { start: 0, end: 5 }));
		expect(result.text).toBe('  a\n  b\n  c');
		expect(result.selection).toEqual({ start: 2, end: 11 });
	});
});

describe('newLine', () => {
	const enter = (text: string, selection = caret(text.length)) => apply(text, newLine(text, selection));

	it('starts a plain new line', () => {
		const result = enter('one');
		expect(result.text).toBe('one\n');
		expect(result.selection).toEqual(caret(4));
	});

	it('keeps the indent', () => {
		expect(enter('  one').text).toBe('  one\n  ');
		expect(enter('\tone').text).toBe('\tone\n\t');
	});

	it('continues a bullet list', () => {
		expect(enter('- one').text).toBe('- one\n- ');
		expect(enter('* one').text).toBe('* one\n* ');
	});

	it('continues a list with its indent', () => {
		const result = enter('  - one');
		expect(result.text).toBe('  - one\n  - ');
		expect(result.selection).toEqual(caret(12));
	});

	it('continues a numbered list', () => {
		expect(enter('1. one').text).toBe('1. one\n2. ');
		expect(enter('9. nine').text).toBe('9. nine\n10. ');
	});

	it('does not take bold text, a rule or a number for a list', () => {
		expect(enter('**bold**').text).toBe('**bold**\n');
		expect(enter('---').text).toBe('---\n');
		expect(enter('2026. year').text).toBe('2026. year\n2027. ');
		expect(enter('1.5 litres').text).toBe('1.5 litres\n');
	});

	it('starts a plain new line after a blank line, without the indent', () => {
		expect(enter('one\n   ').text).toBe('one\n   \n');
	});

	it('uses the text before the caret, and not the whole line', () => {
		const result = enter('- one two', caret(5));
		expect(result.text).toBe('- one\n-  two');
		expect(enter('- one', caret(0)).text).toBe('\n- one');
	});

	it('replaces the selection', () => {
		expect(enter('- one two', { start: 5, end: 9 }).text).toBe('- one\n- ');
	});

	it('ends the list on an empty item: the marker goes, and there is no new line', () => {
		const bullet = enter('- one\n- ');
		expect(bullet.text).toBe('- one\n');
		expect(bullet.selection).toEqual(caret(6));
		expect(enter('1. one\n2. ').text).toBe('1. one\n');
	});

	it('takes the indent of an empty nested item away too', () => {
		expect(enter('- one\n  - ').text).toBe('- one\n');
		expect(enter('- ').text).toBe('');
	});

	it('ends the list when only blanks follow the caret', () => {
		const result = enter('- one\n-   \ntwo', caret(8));
		expect(result.text).toBe('- one\n\ntwo');
		expect(result.selection).toEqual(caret(6));
	});

	it('continues the list when text follows the marker', () => {
		expect(enter('- one', caret(2)).text).toBe('- \n- one');
	});

	it('does not end the list when a selection is replaced', () => {
		expect(enter('- one', { start: 2, end: 5 }).text).toBe('- \n- ');
	});
});
