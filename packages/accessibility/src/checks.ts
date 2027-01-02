// The accessibility checks for Markdown. Pure: text in, findings out, each with its place in the text.

export type FindingKind = 'alt' | 'heading' | 'link-empty' | 'link-vague';

export interface Finding {
	from: number;
	to: number;
	/** The line of `from`, counted from 1. */
	line: number;
	kind: FindingKind;
}

/** Front matter is at the very start, between two lines of `---`. */
const FRONT_MATTER = /^---\r?\n([\s\S]*?\r?\n)??---(?=\r?\n|$)/;

/**
 * A fenced code block, to the fence that closes it, or else to the end of the text. A line of backticks that has more
 * backticks after them is inline code.
 */
const FENCE = /^ {0,3}((`|~)\2{2,})(?!(?<=`).*`).*$(?:\n(?! {0,3}\1\2*[ \t]*\r?$).*)*(?:\n {0,3}\1\2*[ \t]*\r?$)?/gm;

/** Code between backticks. It can go over a line end, but not over a blank line. */
const INLINE_CODE = /(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\r?\n)[\s\S])*?(?<!`)\1(?!`)/g;

const HEADING = /^ {0,3}(#{1,6})(?=\s|$).*?(?=\r?$)/gm;

/** A link or an image. Its text can hold an image, and its URL a pair of brackets. */
const LINK = /(!?)\[((?:!\[[^\]\n]*\]\([^)\n]*\)|[^[\]\n])*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;

const VAGUE = new Set(['click here', 'here', 'read more', 'more', 'link']);

/**
 * `text` with what is not prose covered up, at the same length, so that the places stay the same. Code becomes letters,
 * so that a link with code for its text is not taken for an empty one.
 */
function prose(text: string): string {
	const cover = (by: string) => (match: string) => match.replace(/[^\r\n]/g, by);
	return text.replace(FRONT_MATTER, cover(' ')).replace(FENCE, cover(' ')).replace(INLINE_CODE, cover('x'));
}

/** What is wrong with a link or an image, if anything. */
function linkProblem(image: string, label: string): FindingKind | undefined {
	if (image) return label.trim() ? undefined : 'alt';
	// An image in a link gives it its alt text as a name.
	const name = label
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/[.!:…]+$/, '')
		.toLowerCase();
	if (!name) return 'link-empty';
	return VAGUE.has(name) ? 'link-vague' : undefined;
}

/**
 * The problems that these checks find in `text`, in the order of the text: images without alt text, headings that skip a
 * level, and links whose text says nothing. The title of the page counts as a heading of level 1.
 */
export function checkText(text: string): Finding[] {
	const source = prose(text);
	const found: Omit<Finding, 'line'>[] = [];
	let level = 1;
	for (const { index, 0: heading, 1: marks } of source.matchAll(HEADING)) {
		if (marks!.length > level + 1) found.push({ from: index, to: index + heading.length, kind: 'heading' });
		level = marks!.length;
	}
	for (const { index, 0: link, 1: image, 2: label } of source.matchAll(LINK)) {
		const kind = linkProblem(image!, label!);
		if (kind) found.push({ from: index, to: index + link.length, kind });
	}
	return found
		.sort((a, b) => a.from - b.from)
		.map((finding) => ({ ...finding, line: text.slice(0, finding.from).split('\n').length }));
}
