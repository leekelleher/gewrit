import { describe, expect, it } from 'vitest';
import { cycleHeading, toggleList, toggleQuote } from './blocks.ts';
import type { TextEdit } from './transforms.ts';
import type { GwTextInputSelection } from '@gewrit/core';

type Toggle = (text: string, selection: GwTextInputSelection) => TextEdit | undefined;

/** `|` marks the caret, or both ends of a selection. */
function press(toggle: Toggle, marked: string): string | undefined {
	const [before, selected, after] = marked.split('|');
	const start = before!.length;
	const source = marked.replaceAll('|', '');
	const edit = toggle(source, { start, end: after === undefined ? start : start + selected!.length });
	if (!edit) return undefined;
	const { from, to, insert, selection } = edit;
	const text = source.slice(0, from) + insert + source.slice(to);
	const caret = selection.start === selection.end ? '|' : `|${text.slice(selection.start, selection.end)}|`;
	return text.slice(0, selection.start) + caret + text.slice(selection.end);
}

const bullets: Toggle = (text, selection) => toggleList(text, selection, 'unordered');
const numbers: Toggle = (text, selection) => toggleList(text, selection, 'ordered');

describe('toggleList', () => {
	it('puts a marker on the line of the caret, and takes it off again', () => {
		expect(press(bullets, 'a\nco|w')).toBe('a\n- co|w');
		expect(press(bullets, 'a\n- co|w')).toBe('a\nco|w');
		expect(press(numbers, '|cow')).toBe('1. |cow');
		expect(press(numbers, '1. |cow')).toBe('|cow');
	});

	it('puts a marker on an empty line', () => {
		expect(press(bullets, '|')).toBe('- |');
	});

	it('keeps the caret on its line when it was in the marker', () => {
		expect(press(bullets, 'a\n-| cow')).toBe('a\n|cow');
	});

	it('numbers the selected lines, after their indent, and leaves blank lines', () => {
		expect(press(numbers, '|a\n\n  b\nc|')).toBe('|1. a\n\n  2. b\n3. c|');
		expect(press(numbers, '|1. a\n\n  2. b\n3. c|')).toBe('|a\n\n  b\nc|');
	});

	it('changes the kind of a list', () => {
		expect(press(numbers, '|- a\n* b|')).toBe('|1. a\n2. b|');
		expect(press(bullets, '|1. a\n2. b|')).toBe('|- a\n- b|');
	});

	it('completes a list that only some lines are in', () => {
		expect(press(bullets, '|- a\nb|')).toBe('|- a\n- b|');
	});

	it('moves a selection within a line with its text', () => {
		expect(press(bullets, 'a |cow| here')).toBe('- a |cow| here');
	});

	it('does nothing on blank lines only', () => {
		expect(press(bullets, '|\n\n|')).toBeUndefined();
	});
});

describe('toggleQuote', () => {
	it('quotes the line of the caret, and takes it off again', () => {
		expect(press(toggleQuote, 'co|w')).toBe('> co|w');
		expect(press(toggleQuote, '> co|w')).toBe('co|w');
		expect(press(toggleQuote, '|')).toBe('> |');
	});

	it('quotes every selected line, blank ones too', () => {
		expect(press(toggleQuote, '|- a\n\nb|')).toBe('|> - a\n> \n> b|');
		expect(press(toggleQuote, '|> - a\n>\n> b|')).toBe('|- a\n\nb|');
	});

	it('does not quote a quoted line again', () => {
		expect(press(toggleQuote, '|> a\nb|')).toBe('|> a\n> b|');
	});
});

describe('cycleHeading', () => {
	it('goes from a plain line to levels 2, 3 and 4, and back', () => {
		expect(press(cycleHeading, 'co|w')).toBe('## co|w');
		expect(press(cycleHeading, '## co|w')).toBe('### co|w');
		expect(press(cycleHeading, '### co|w')).toBe('#### co|w');
		expect(press(cycleHeading, '#### co|w')).toBe('co|w');
	});

	it('takes level 1 to 2, and levels 5 and 6 to plain', () => {
		expect(press(cycleHeading, '# co|w')).toBe('## co|w');
		expect(press(cycleHeading, '##### co|w')).toBe('co|w');
		expect(press(cycleHeading, '###### co|w')).toBe('co|w');
	});

	it('starts a heading on an empty line, and does not take a hashtag for a heading', () => {
		expect(press(cycleHeading, '|')).toBe('## |');
		expect(press(cycleHeading, '#co|w')).toBe('## #co|w');
	});

	it('lets the first line that is not blank decide for all of them, and leaves blank lines', () => {
		expect(press(cycleHeading, '|\n## a\n\nb|')).toBe('|\n### a\n\n### b|');
	});
});
