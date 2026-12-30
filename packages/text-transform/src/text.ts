import { randomInt } from '@gewrit/core';

/**
 * Apply `change` to the lines of `text`. A newline at the end stays at the end: it ends the last line, it does not
 * start an empty one.
 */
function mapLines(text: string, change: (lines: string[]) => string[]): string {
	const trailing = text.endsWith('\n');
	const lines = (trailing ? text.slice(0, -1) : text).split('\n');
	return change(lines).join('\n') + (trailing ? '\n' : '');
}

/** The lines in the order of `culture`, with numbers by value: "item 2" comes before "item 10". */
export function sortLines(text: string, culture: string): string {
	const { compare } = new Intl.Collator(culture, { numeric: true });
	return mapLines(text, (lines) => lines.sort(compare));
}

/** The lines in random order. Every order has the same odds (Fisher-Yates). */
export function shuffleLines(text: string): string {
	return mapLines(text, (lines) => {
		for (let index = lines.length - 1; index > 0; index--) {
			const other = randomInt(index + 1);
			[lines[index], lines[other]] = [lines[other]!, lines[index]!];
		}
		return lines;
	});
}

/** Base64 of the text as UTF-8. `btoa()` alone fails on any character above U+00FF. */
export function encodeBase64(text: string): string {
	let binary = '';
	for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
	return btoa(binary);
}

/** The text of a Base64 string. White space is ignored. Throws when it is not Base64, or not UTF-8 text. */
export function decodeBase64(base64: string): string {
	const binary = atob(base64.replace(/\s+/g, ''));
	return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}
