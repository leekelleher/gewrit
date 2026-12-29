import type { GwTextInputApi } from '@gewrit/core';
import { describe, expect, it } from 'vitest';
import { insertImages } from './insert.ts';

/** A text input that keeps text and a selection. `|` marks the caret, or both ends of a selection. */
function insert(marked: string, ...urls: string[]): string {
	const [before, selected, after] = marked.split('|');
	const state =
		after === undefined
			? { text: `${before}${selected}`, start: before!.length, end: before!.length }
			: { text: `${before}${selected}${after}`, start: before!.length, end: before!.length + selected!.length };
	insertImages(
		{
			getText: () => state.text,
			getSelection: () => ({ start: state.start, end: state.end }),
			setSelection: (start: number, end: number) => Object.assign(state, { start, end }),
			replaceSelection: (text: string) => {
				state.text = state.text.slice(0, state.start) + text + state.text.slice(state.end);
				state.end = state.start + text.length;
				state.start = state.end;
			},
		} as unknown as GwTextInputApi,
		urls,
	);
	const { text, start, end } = state;
	const caret = start === end ? '|' : `|${text.slice(start, end)}|`;
	return text.slice(0, start) + caret + text.slice(end);
}

describe('insertImages', () => {
	it('inserts a Markdown image, with the caret where the alt text goes', () => {
		expect(insert('a | b', '/x.png')).toBe('a ![|](/x.png) b');
	});

	it('takes the selection as the alt text', () => {
		expect(insert('a |cow| b', '/x.png')).toBe('a ![cow](/x.png)| b');
	});

	it('inserts only the path in the front matter', () => {
		expect(insert('---\nimage: |\n---\n\nText', '/x.png')).toBe('---\nimage: /x.png|\n---\n\nText');
		expect(insert('---\nimage: |old.png|\n---', '/x.png')).toBe('---\nimage: /x.png|\n---');
	});

	it('takes what comes before and after the front matter for the body', () => {
		expect(insert('|---\na: 1\n---\n', '/x.png')).toBe('![|](/x.png)---\na: 1\n---\n');
		expect(insert('---\na: 1\n---\n|', '/x.png')).toBe('---\na: 1\n---\n![|](/x.png)');
		// A line of three hyphens with nothing to close it is a rule, not front matter.
		expect(insert('---\n|', '/x.png')).toBe('---\n![|](/x.png)');
	});

	it('never puts an image inside another: it goes on the line after', () => {
		// Where the caret is left after an insert.
		expect(insert('![|](/a.png) text', '/x.png')).toBe('![](/a.png)\n![|](/x.png) text');
		expect(insert('![a cow|](/a.png)', '/x.png')).toBe('![a cow](/a.png)\n![|](/x.png)');
		expect(insert('![a |cow|](/a.png)', '/x.png')).toBe('![a cow](/a.png)\n![|](/x.png)');
		expect(insert('![](/a|.png)', '/x.png')).toBe('![](/a.png)\n![|](/x.png)');
		// Just before and just after an image is not inside it.
		expect(insert('|![](/a.png)', '/x.png')).toBe('![|](/x.png)![](/a.png)');
		expect(insert('![](/a.png)|', '/x.png')).toBe('![](/a.png)![|](/x.png)');
	});

	it('puts several images on lines of their own', () => {
		expect(insert('a |b| c', '/x.png', '/y.png')).toBe('a ![](/x.png)\n![](/y.png)| c');
		expect(insert('---\ni: |\n---', '/x.png', '/y.png')).toBe('---\ni: /x.png\n/y.png|\n---');
	});
});
