import { describe, expect, it } from 'vitest';
import { deriveId, newDocumentTemplate, slugify, suggestId } from './front-matter.ts';
import type { TextRange } from './front-matter.ts';

const apply = (text: string, edit: TextRange) => text.slice(0, edit.from) + edit.insert + text.slice(edit.to);

describe('newDocumentTemplate', () => {
	it('has front matter with the date, and the caret after "title: "', () => {
		const { text, caret } = newDocumentTemplate('2026-12-12');
		expect(text).toBe('---\ntitle: \ndate: 2026-12-12\nslug: \ntags: \n---\n\n');
		expect(text.slice(0, caret)).toBe('---\ntitle: ');
	});
});

describe('slugify', () => {
	it('makes a lower case slug of a-z, 0-9 and hyphens', () => {
		expect(slugify('Hello, World!')).toBe('hello-world');
		expect(slugify('  --A  b-- ')).toBe('a-b');
		expect(slugify('Blåbærgrød på Ærø')).toBe('blaabaergroed-paa-aeroe');
		expect(slugify('Café Straße')).toBe('cafe-strasse');
		expect(slugify('!!!')).toBe('');
	});
});

describe('deriveId', () => {
	it('takes the date and the slug', () => {
		const text = '---\ntitle: Hello\ndate: 2026-12-12\nslug: hello-there\n---\n\nBody';
		expect(deriveId(text)).toEqual({ id: '2026-12-12-hello-there', edit: undefined });
	});

	it('takes the date from the start of a longer value, and unquotes', () => {
		expect(deriveId('---\ndate: "2026-12-12T10:00"\nslug: \'a\'\n---\n')?.id).toBe('2026-12-12-a');
	});

	it('takes the slug of the title when the slug is empty, and says how to write it into the text', () => {
		const text = '---\ntitle: Hello, World!\ndate: 2026-12-12\nslug: \ntags: \n---\n';
		const result = deriveId(text)!;
		expect(result.id).toBe('2026-12-12-hello-world');
		expect(apply(text, result.edit!)).toBe(
			'---\ntitle: Hello, World!\ndate: 2026-12-12\nslug: hello-world\ntags: \n---\n',
		);
	});

	it('takes the slug of the title when the empty slug has no trailing space', () => {
		const text = '---\ntitle: Hi\ndate: 2026-12-12\nslug:\n---\n';
		const result = deriveId(text)!;
		expect(apply(text, result.edit!)).toBe('---\ntitle: Hi\ndate: 2026-12-12\nslug:hi\n---\n');
	});

	it('does not derive an id from front matter that lacks something', () => {
		expect(deriveId('No front matter')).toBeUndefined();
		expect(deriveId('---\ntitle: A\nslug: a\n---\n')).toBeUndefined();
		expect(deriveId('---\ntitle: A\ndate: yesterday\nslug: a\n---\n')).toBeUndefined();
		expect(deriveId('---\ntitle: A\ndate: 2026-12-12\n---\n')).toBeUndefined();
		expect(deriveId('---\ndate: 2026-12-12\nslug: \n---\n')).toBeUndefined();
		expect(deriveId('---\ndate: 2026-12-12\nslug: Not A Slug\n---\n')).toBeUndefined();
	});

	it('needs the front matter to start the text, and to be closed', () => {
		expect(deriveId('Intro\n---\ndate: 2026-12-12\nslug: a\n---\n')).toBeUndefined();
		expect(deriveId('---\ndate: 2026-12-12\nslug: a\n')).toBeUndefined();
	});

	it('does not read fields from the body', () => {
		expect(deriveId('---\ndate: 2026-12-12\n---\nslug: a\n')).toBeUndefined();
	});
});

describe('suggestId', () => {
	it('uses the date and the slug of the title', () => {
		expect(suggestId('---\ntitle: Hello There\ndate: 2026-12-12\nslug: \n---\n\nBody text')).toBe(
			'2026-12-12-hello-there',
		);
	});

	it('uses the title without a date', () => {
		expect(suggestId('---\ntitle: Hello\n---\n')).toBe('hello');
	});

	it('uses the first line of the body when there is no title', () => {
		expect(suggestId('---\ndate: 2026-12-12\n---\n\n# A heading\nMore')).toBe('2026-12-12-a-heading');
		expect(suggestId('\n\nJust some text\nMore')).toBe('just-some-text');
	});

	it('is empty when there is nothing to go on', () => {
		expect(suggestId('')).toBe('');
		expect(suggestId('---\n---\n')).toBe('');
	});
});
