/** Letters that have a written form of their own, where removing the accent would give another word. */
const LETTERS: Record<string, string> = { æ: 'ae', ø: 'oe', å: 'aa', ß: 'ss' };

/** Lower case words with hyphens between them, in the letters that a filename accepts. */
export const slug = (value: string): string =>
	value
		.toLowerCase()
		.replace(/[æøåß]/g, (letter) => LETTERS[letter]!)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/**
 * The filename that a pattern such as `{date}-{title}` gives: each name is a field, and its value becomes a slug.
 * An empty field is left out, with the separator next to it. The result is a valid document id, or empty.
 */
export const fileName = (pattern: string, values: Record<string, unknown>): string =>
	pattern
		.replace(/\{([^}]*)\}/g, (_match, key: string) => slug(String(values[key] ?? '')))
		.replace(/[^A-Za-z0-9._-]+/g, '-')
		.replace(/([._-])[._-]+/g, '$1')
		.replace(/^[._-]+|[._-]+$/g, '');
