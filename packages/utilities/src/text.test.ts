import { describe, expect, it } from 'vitest';
import { decodeBase64, encodeBase64, shuffleLines, sortLines } from './text.ts';

describe('sortLines', () => {
	it('puts the lines in order, with numbers by value', () => {
		expect(sortLines('item 10\nitem 2\nitem 1', 'en')).toBe('item 1\nitem 2\nitem 10');
	});

	it('ignores the case, as a person expects', () => {
		expect(sortLines('b\nA\nc\nB', 'en')).toBe('A\nb\nB\nc');
	});

	it('follows the culture', () => {
		// In Danish, "å" is the last letter of the alphabet. In English it sorts with "a".
		expect(sortLines('å\nz\na', 'da')).toBe('a\nz\nå');
		expect(sortLines('å\nz\na', 'en')).toBe('a\nå\nz');
	});

	it('keeps a newline at the end at the end', () => {
		expect(sortLines('b\na\n', 'en')).toBe('a\nb\n');
		expect(sortLines('', 'en')).toBe('');
		expect(sortLines('\n', 'en')).toBe('\n');
	});
});

describe('shuffleLines', () => {
	const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`);

	it('keeps every line, once', () => {
		const shuffled = shuffleLines(lines.join('\n')).split('\n');
		expect([...shuffled].sort()).toEqual([...lines].sort());
	});

	it('changes the order', () => {
		// One in 20! chance that the order stays.
		expect(shuffleLines(lines.join('\n'))).not.toBe(lines.join('\n'));
	});

	it('keeps a newline at the end at the end, and leaves one line alone', () => {
		expect(shuffleLines('one\n')).toBe('one\n');
		expect(shuffleLines('one')).toBe('one');
		expect(shuffleLines(lines.join('\n') + '\n').endsWith('\n')).toBe(true);
	});
});

describe('Base64', () => {
	it('encodes and decodes text', () => {
		expect(encodeBase64('Hello, Gewrit')).toBe('SGVsbG8sIEdld3JpdA==');
		expect(decodeBase64('SGVsbG8sIEdld3JpdA==')).toBe('Hello, Gewrit');
	});

	it('handles text outside Latin-1, as UTF-8', () => {
		const text = 'blåbærgrød — 日本語 🙂';
		expect(decodeBase64(encodeBase64(text))).toBe(text);
	});

	it('ignores white space when it decodes', () => {
		expect(decodeBase64('SGVs\n bG8s\tIEdl\r\nd3Jp dA==\n')).toBe('Hello, Gewrit');
	});

	it('throws on text that is not Base64, and on Base64 that is not UTF-8 text', () => {
		expect(() => decodeBase64('not base64!')).toThrow();
		expect(() => decodeBase64('/w==')).toThrow();
	});
});
