import { describe, expect, it } from 'vitest';
import { insertLink, pasteLink } from './link.ts';
import type { TextEdit } from './transforms.ts';

/** `|` marks the caret, or both ends of a selection. */
function state(marked: string) {
	const [before, selected, after] = marked.split('|');
	const start = before!.length;
	const end = after === undefined ? start : start + selected!.length;
	return { text: marked.replaceAll('|', ''), selection: { start, end } };
}

function result(text: string, { from, to, insert, selection: { start, end } }: TextEdit): string {
	const next = text.slice(0, from) + insert + text.slice(to);
	const caret = start === end ? '|' : `|${next.slice(start, end)}|`;
	return next.slice(0, start) + caret + next.slice(end);
}

describe('insertLink', () => {
	const insert = (marked: string) => {
		const { text, selection } = state(marked);
		return result(text, insertLink(text, selection));
	};

	it('makes the selection the link text, with the caret where the address goes', () => {
		expect(insert('a |cow| b')).toBe('a [cow](|) b');
	});

	it('puts the caret where the link text goes when nothing is selected', () => {
		expect(insert('a | b')).toBe('a [|]() b');
	});

	it('makes a selected URL the address', () => {
		expect(insert('a |https://example.com/x| b')).toBe('a [|](https://example.com/x) b');
	});
});

describe('pasteLink', () => {
	const paste = (marked: string, pasted: string) => {
		const { text, selection } = state(marked);
		const edit = pasteLink(text, selection, pasted);
		return edit && result(text, edit);
	};

	it('makes the selected text a link to the pasted URL', () => {
		expect(paste('a |cow| b', 'https://example.com')).toBe('a [cow](https://example.com)| b');
		expect(paste('|cow|', ' HTTP://example.com/a?b=c#d \n')).toBe('[cow](HTTP://example.com/a?b=c#d)|');
	});

	it.each([
		'text',
		'example.com',
		'/blog/post',
		'mailto:a@example.com',
		'https://',
		'https://a.example https://b.example',
		'see https://example.com',
		'',
	])('pastes "%s" as usual', (pasted) => {
		expect(paste('|cow|', pasted)).toBeUndefined();
	});

	it('pastes as usual with only a caret', () => {
		expect(paste('a | b', 'https://example.com')).toBeUndefined();
	});

	it('pastes as usual over a URL, over several lines, and over the address of a link', () => {
		expect(paste('|https://old.example|', 'https://example.com')).toBeUndefined();
		expect(paste('|one\ntwo|', 'https://example.com')).toBeUndefined();
		expect(paste('[cow](|/old|)', 'https://example.com')).toBeUndefined();
	});

	it('pastes as usual in the front matter, and makes a link after it', () => {
		expect(paste('---\nwebsite: |old|\n---\n', 'https://example.com')).toBeUndefined();
		expect(paste('---\na: 1\n---\n|cow|', 'https://example.com')).toBe('---\na: 1\n---\n[cow](https://example.com)|');
		// A line of three hyphens with nothing to close it is a rule, not front matter.
		expect(paste('---\n|cow|', 'https://example.com')).toBe('---\n[cow](https://example.com)|');
	});
});
