// A Gewrit extension package that adds a check to "Check accessibility". It needs the `accessibility` package, and
// imports nothing: a check is a function from the text to the problems in it.

/** The name of the package. */
export const name = 'Accessibility check example';

/** A line in bold with nothing around it, which looks like a heading and is not one. A blank line or an end of the text is on each side. */
const BOLD_LINE = /^(?<!\S[ \t]*\r?\n)(\*\*|__)(?!\s)(?:(?!\1).)+(?<!\s)\1(?=[ \t]*\r?$)(?![ \t]*\r?\n[ \t]*\S)/gm;

/**
 * `prose` is the text with front matter and code covered, so a code example is not reported.
 *
 * @type {import('@gewrit/accessibility').GwAccessibilityCheck}
 */
const boldAsHeading = ({ prose }) =>
	[...prose.matchAll(BOLD_LINE)].map((match) => ({
		from: match.index,
		to: match.index + match[0].length,
		message: 'A bold line is used as a heading',
		repair: 'If it is a heading, make it one with "Heading".',
	}));

/** @type {import('@gewrit/accessibility').GwAccessibilityCheckManifest[]} */
export const extensions = [
	{
		type: 'accessibilityCheck',
		alias: 'Example.AccessibilityCheck.BoldHeading',
		name: 'Bold is not a heading',
		api: async () => ({ default: boldAsHeading }),
	},
];
