import { describe, expect, it } from 'vitest';
import { checkText } from './checks.ts';

/** Each finding as its kind, its line and the text that it selects. */
const check = (text: string) => checkText(text).map(({ kind, line, from, to }) => [kind, line, text.slice(from, to)]);

describe('images', () => {
	it('reports an image without alt text', () => {
		expect(check('a\n![](/x.png) ![ ](/y.png) ![cow](/z.png)')).toEqual([
			['alt', 2, '![](/x.png)'],
			['alt', 2, '![ ](/y.png)'],
		]);
	});
});

describe('headings', () => {
	it('reports a level more than one below the last one', () => {
		expect(check('## a\n#### b\n## c\n### d\n# e\n### f')).toEqual([
			['heading', 2, '#### b'],
			['heading', 6, '### f'],
		]);
	});

	it('counts the page title as level 1', () => {
		expect(check('### a')).toEqual([['heading', 1, '### a']]);
		expect(check('## a')).toEqual([]);
	});

	it('does not take a hashtag or a quoted heading for a heading', () => {
		expect(check('###a\n> ### b')).toEqual([]);
	});
});

describe('link text', () => {
	it('reports a link without text', () => {
		expect(check('[](/x) [ ](/y)')).toEqual([
			['link-empty', 1, '[](/x)'],
			['link-empty', 1, '[ ](/y)'],
		]);
	});

	it('reports vague text, whatever its case, marks and punctuation', () => {
		expect(
			check('[Click here](/a) [**here**](/b) [Read more…](/c) [more.](/d) [link](/e)').map(([kind]) => kind),
		).toEqual(Array(5).fill('link-vague'));
		expect(check('[here is the plan](/a) [`here`](/b) <https://example.com>')).toEqual([]);
	});

	it('takes the alt text of an image in a link as its text', () => {
		expect(check('[![Home](/h.png)](/)')).toEqual([]);
		expect(check('[![](/h.png)](/)')).toEqual([['link-empty', 1, '[![](/h.png)](/)']]);
	});

	it('reads a URL with brackets to its end', () => {
		expect(check('[here](https://example.com/a_(b))')).toEqual([
			['link-vague', 1, '[here](https://example.com/a_(b))'],
		]);
	});
});

describe('what is not checked', () => {
	it('skips front matter', () => {
		expect(check('---\nimage: "![](/x.png)"\n---\n![](/y.png)')).toEqual([['alt', 4, '![](/y.png)']]);
		expect(check('---\r\n### a\r\n---\r\n')).toEqual([]);
	});

	it('skips fenced code, to its end or to the end of the text', () => {
		expect(check('```md\n![](/x.png)\n~~~\n```\n~~~~\n### a\n~~~\n~~~~\n![](/y.png)')).toEqual([
			['alt', 9, '![](/y.png)'],
		]);
		expect(check('```\n![](/x.png)')).toEqual([]);
	});

	it('does not take a line that starts with inline code of three backticks for a fence', () => {
		expect(check('```npm i``` installs it.\n\n![](a.png)')).toEqual([['alt', 3, '![](a.png)']]);
		expect(check('~~~ `a`\n![](a.png)\n~~~')).toEqual([]);
	});

	it('skips inline code', () => {
		expect(check('`![](/x.png)` and ``a ` [here](/y)`` ![](/z.png)')).toEqual([['alt', 1, '![](/z.png)']]);
	});
});

it('gives the findings in the order of the text', () => {
	expect(check('[here](/a)\n![](/b.png)\n### c').map(([kind]) => kind)).toEqual(['link-vague', 'alt', 'heading']);
});
