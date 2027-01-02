// The built-in accessibility checks for Markdown. Pure: text in, findings out, each with its place in the text.
import type { GwAccessibilityCheckSource, GwAccessibilityFinding } from './types.ts';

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
export function prose(text: string): string {
	const cover = (by: string) => (match: string) => match.replace(/[^\r\n]/g, by);
	return text.replace(FRONT_MATTER, cover(' ')).replace(FENCE, cover(' ')).replace(INLINE_CODE, cover('x'));
}

/** A finding with the terms of `kind`. */
function finding(from: number, length: number, kind: string): GwAccessibilityFinding {
	return { from, to: from + length, message: `#accessibility_${kind}`, repair: `#accessibility_${kind}_repair` };
}

/** The name that a link gets from its text. An image in it gives its alt text. */
function linkName(label: string): string {
	return label
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/[.!:…]+$/, '')
		.toLowerCase();
}

/** Images without alt text. */
export function altText({ prose }: GwAccessibilityCheckSource): GwAccessibilityFinding[] {
	return [...prose.matchAll(LINK)]
		.filter(([, image, label]) => image && !label!.trim())
		.map((match) => finding(match.index, match[0].length, 'alt'));
}

/** Headings that skip a level. The title of the page counts as a heading of level 1. */
export function headings({ prose }: GwAccessibilityCheckSource): GwAccessibilityFinding[] {
	const found: GwAccessibilityFinding[] = [];
	let level = 1;
	for (const { index, 0: heading, 1: marks } of prose.matchAll(HEADING)) {
		if (marks!.length > level + 1) found.push(finding(index, heading.length, 'heading'));
		level = marks!.length;
	}
	return found;
}

/** Links whose text says nothing. */
export function links({ prose }: GwAccessibilityCheckSource): GwAccessibilityFinding[] {
	return [...prose.matchAll(LINK)].flatMap(({ index, 0: link, 1: image, 2: label }) => {
		if (image) return [];
		const name = linkName(label!);
		if (name && !VAGUE.has(name)) return [];
		return [finding(index, link.length, name ? 'link-vague' : 'link-empty')];
	});
}
