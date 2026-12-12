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
});

describe('insertTab', () => {
	it('puts two spaces at the start of the selection', () => {
		const result = apply('abcd', insertTab('abcd', { start: 1, end: 3 }));
		expect(result.text).toBe('a  bcd');
		expect(result.selection).toEqual(caret(3));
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
});
