import { describe, expect, it } from 'vitest';
import { readFrontMatter, setBody, setField } from './front-matter.ts';

const POST = `---
# The post
title: Hello # the title
date: 2026-09-02
tags:
  - meta
  - garden # the plants
unknown: {a: 1}
---

The first post.
`;

describe('readFrontMatter', () => {
	it('reads the fields, their YAML and the body', () => {
		const read = readFrontMatter(POST)!;
		expect(read.values).toEqual({ title: 'Hello', date: '2026-09-02', tags: ['meta', 'garden'], unknown: { a: 1 } });
		expect(read.raw.title).toBe('Hello');
		expect(read.raw.unknown).toBe('{a: 1}');
		expect(read.body).toBe('The first post.\n');
	});

	it('takes a text without front matter as the body', () => {
		expect(readFrontMatter('Just text.\n')).toEqual({ values: {}, raw: {}, body: 'Just text.\n' });
		expect(readFrontMatter('')).toEqual({ values: {}, raw: {}, body: '' });
		expect(readFrontMatter('---\nnot closed')).toEqual({ values: {}, raw: {}, body: '---\nnot closed' });
	});

	it('reads an empty block, and one with only a comment', () => {
		expect(readFrontMatter('---\n---\nText')).toEqual({ values: {}, raw: {}, body: 'Text' });
		expect(readFrontMatter('---\n# c\n...\nText')?.body).toBe('Text');
	});

	it('reads an alias of an anchor', () => {
		expect(readFrontMatter('---\na: &x 1\nb: *x\n---\n')?.values).toEqual({ a: 1, b: 1 });
	});

	it('refuses YAML that does not parse, and front matter that is not a map of keys', () => {
		for (const block of [
			'a: [',
			'a: 1\na: 2',
			'- one',
			'just text',
			'{a: 1}',
			'a: *nothing',
			'1: one',
			'[a]: one',
			'? a',
		]) {
			expect(readFrontMatter(`---\n${block}\n---\n`), block).toBeUndefined();
		}
	});
});

describe('setField', () => {
	const changed = (key: string, value: unknown, from = POST) => setField(from, key, value);

	it('changes one value, and no other byte', () => {
		expect(changed('title', 'Winter')).toBe(POST.replace('title: Hello', 'title: Winter'));
		expect(changed('date', '2026-12-28')).toBe(POST.replace('2026-09-02', '2026-12-28'));
		expect(changed('title', 'a: b')).toBe(POST.replace('title: Hello', 'title: "a: b"'));
	});

	it('keeps the quotes of a value', () => {
		expect(setField('---\na: \'x\' # c\nb: "y"\n---\n', 'a', 'z')).toBe('---\na: \'z\' # c\nb: "y"\n---\n');
		expect(setField('---\nb: "why"\n---\n', 'b', 'z')).toBe('---\nb: "z"\n---\n');
	});

	it('drops quotes that only the old value needed, such as for a space while typing', () => {
		const typing = setField('---\na: Winter\n---\n', 'a', 'Winter ');
		expect(typing).toBe('---\na: "Winter "\n---\n');
		expect(setField(typing, 'a', 'Winter i')).toBe('---\na: Winter i\n---\n');
		expect(setField('---\na: "2026-12-28"\n---\n', 'a', 'x')).toBe('---\na: "x"\n---\n');
	});

	it('writes text that YAML 1.1 reads as another type with quotes', () => {
		expect(setField('---\na: x\n---\n', 'a', 'no')).toBe('---\na: "no"\n---\n');
		expect(setField('---\na: x\n---\n', 'a', '12')).toBe('---\na: "12"\n---\n');
	});

	it('does not quote a date, or a date with a time', () => {
		expect(setField('---\na: x\n---\n', 'a', '2026-12-28')).toBe('---\na: 2026-12-28\n---\n');
		expect(setField('---\na: x\n---\n', 'a', '2026-12-28T14:30')).toBe('---\na: 2026-12-28T14:30\n---\n');
	});

	it('keeps the layout and the comments of a list', () => {
		expect(changed('tags', ['meta', 'garden', 'snow'])).toBe(
			POST.replace('  - garden # the plants\n', '  - garden # the plants\n  - snow\n'),
		);
		expect(setField('---\nt:\n- a\nz: 1\n---\n', 't', ['a', 'b'])).toBe('---\nt:\n- a\n- b\nz: 1\n---\n');
		expect(setField('---\nt: [a] # c\n---\n', 't', ['a', 'b'])).toBe('---\nt: [a, b] # c\n---\n');
		expect(setField('---\nt: [ a ]\n---\n', 't', ['a', 'b'])).toBe('---\nt: [ a, b ]\n---\n');
	});

	it('writes text of more than one line as a block, and back', () => {
		const block = setField('---\na: x\nb: 1\n---\n', 'a', 'one\ntwo');
		expect(block).toBe('---\na: |-\n  one\n  two\nb: 1\n---\n');
		expect(setField(block, 'a', 'three')).toBe('---\na: three\nb: 1\n---\n');
		expect(setField('---\na: x # c\nb: 1\n---\n', 'a', 'one\ntwo')).toBe('---\na: "one\\ntwo" # c\nb: 1\n---\n');
	});

	it('writes other types of value', () => {
		expect(setField('---\na: x\n---\n', 'a', 4)).toBe('---\na: 4\n---\n');
		expect(setField('---\na: "x"\n---\n', 'a', false)).toBe('---\na: false\n---\n');
		expect(setField('---\na:\nb: 1\n---\n', 'a', 'v')).toBe('---\na: v\nb: 1\n---\n');
		expect(setField('---\na: x\n---\n', 'a', ['z'])).toBe('---\na:\n  - z\n---\n');
	});

	it('adds a new key at the end of the block', () => {
		expect(changed('rating', 4)).toBe(POST.replace('unknown: {a: 1}\n', 'unknown: {a: 1}\nrating: 4\n'));
		expect(setField('---\n---\nText', 'a', 1)).toBe('---\na: 1\n---\nText');
	});

	it('makes the block with the first value, before the body', () => {
		expect(setField('', 'title', 'Winter')).toBe('---\ntitle: Winter\n---\n');
		expect(setField('Text\n', 'title', 'Winter')).toBe('---\ntitle: Winter\n---\n\nText\n');
	});

	it('removes a key with its lines', () => {
		expect(changed('title', undefined)).toBe(POST.replace('title: Hello # the title\n', ''));
		expect(changed('tags', undefined)).toBe(POST.replace('tags:\n  - meta\n  - garden # the plants\n', ''));
		expect(setField('---\na: |\n  x\nb: 1\n---\n', 'a', undefined)).toBe('---\nb: 1\n---\n');
		expect(setField('---\na:\nb: 1\n---\n', 'a', undefined)).toBe('---\nb: 1\n---\n');
	});

	it('removes the block with its last key, and keeps one that has a comment', () => {
		expect(setField('---\na: 1\n---\n\nText\n', 'a', undefined)).toBe('Text\n');
		expect(setField('---\n# c\na: 1\n---\n', 'a', undefined)).toBe('---\n# c\n---\n');
	});

	it('does nothing to remove a key that is not there, or with front matter that it cannot read', () => {
		expect(changed('nothing', undefined)).toBe(POST);
		expect(setField('---\na: [\n---\n', 'a', 1)).toBe('---\na: [\n---\n');
	});

	it('keeps the line ends, and a last line without one', () => {
		expect(setField('---\r\na: 1\r\n---\r\n\r\nText\r\n', 'b', ['x'])).toBe(
			'---\r\na: 1\r\nb:\r\n  - x\r\n---\r\n\r\nText\r\n',
		);
		expect(setField('---\na: 1\n---', 'a', 2)).toBe('---\na: 2\n---');
	});
});

describe('setBody', () => {
	it('replaces the body, and keeps the block', () => {
		expect(setBody(POST, 'Changed.\n')).toBe(POST.replace('The first post.\n', 'Changed.\n'));
		expect(setBody('---\na: 1\n---\nText', 'More')).toBe('---\na: 1\n---\nMore');
		expect(setBody('Text', 'More')).toBe('More');
	});

	it('puts an empty line between the block and a body that is new', () => {
		expect(setBody('---\na: 1\n---\n', 'Text')).toBe('---\na: 1\n---\n\nText');
		expect(setBody('---\na: 1\n---', 'Text')).toBe('---\na: 1\n---\n\nText');
		expect(setBody('---\na: 1\n---\n', '')).toBe('---\na: 1\n---\n');
	});

	it('uses the line ends of the block', () => {
		expect(setBody('---\r\na: 1\r\n---\r\n\r\nx', 'one\ntwo')).toBe('---\r\na: 1\r\n---\r\n\r\none\r\ntwo');
	});

	it('replaces a text whose block it cannot read', () => {
		expect(setBody('---\na: [\n---\nx', 'y')).toBe('---\na: [\n---\ny');
	});
});

describe('text that could be read in another way', () => {
	const FENCED = '---\nHello\n---\n';

	it('keeps a body that looks like front matter as the body', () => {
		for (const from of ['', 'a: 1'].map((yaml) => (yaml ? setField('', 'a', 1) : ''))) {
			const once = setBody(from, FENCED);
			expect(readFrontMatter(once)?.body).toBe(FENCED);
			expect(readFrontMatter(setBody(once, `${FENCED}x`))?.body).toBe(`${FENCED}x`);
		}
		expect(setBody('', FENCED)).toBe(`---\n---\n\n${FENCED}`);
	});

	it('keeps it as the body when the last key is removed', () => {
		const text = setField(`---\na: 1\n---\n\n${FENCED}`, 'a', undefined);
		expect(readFrontMatter(text)).toEqual({ values: {}, raw: {}, body: FENCED });
	});

	it('keeps the anchor of a value that changes', () => {
		const text = setField('---\na: &x foo\nb: *x\n---\n', 'a', 'bar');
		expect(text).toBe('---\na: &x bar\nb: *x\n---\n');
		expect(setField('---\na: &x [p]\nb: *x\n---\n', 'a', ['p', 'q'])).toContain('&x');
	});

	it('does not make a change that leaves YAML that cannot be read', () => {
		const text = '---\na: &x foo\nb: *x\n---\n';
		expect(setField(text, 'a', undefined)).toBe(text);
	});

	it('reads back text that ends in empty lines or spaces', () => {
		for (const value of ['a\n\n', '\n', 'a \n', 'a\n']) {
			const text = setField('---\nk: old\nz: 1\n---\n', 'k', value);
			expect(readFrontMatter(text)?.values, JSON.stringify(value)).toEqual({ k: value, z: 1 });
		}
	});
});

describe('a byte order mark', () => {
	const BOM = '\uFEFF';
	const text = `${BOM}---\ntitle: Hello\n---\n\nBody\n`;

	it('is not in the way of the front matter', () => {
		expect(readFrontMatter(text)).toEqual({ values: { title: 'Hello' }, raw: { title: 'Hello' }, body: 'Body\n' });
		expect(readFrontMatter(`${BOM}Body\n`)?.body).toBe('Body\n');
	});

	it('stays at the start when a field or the body changes', () => {
		expect(setField(text, 'title', 'New')).toBe(`${BOM}---\ntitle: New\n---\n\nBody\n`);
		expect(setField(text, 'title', undefined)).toBe(`${BOM}Body\n`);
		expect(setBody(text, 'Other\n')).toBe(`${BOM}---\ntitle: Hello\n---\n\nOther\n`);
		expect(setBody(`${BOM}Body\n`, 'Other\n')).toBe(`${BOM}Other\n`);
		expect(setField(`${BOM}Body\n`, 'a', 'b')).toBe(`${BOM}---\na: b\n---\n\nBody\n`);
	});
});
