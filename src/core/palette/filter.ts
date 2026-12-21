/** Does the text hold every word of the query? Case does not matter, and the words may come in any order. */
export function matches(texts: readonly string[], query: string): boolean {
	const text = texts.join(' ').toLowerCase();
	return query
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean)
		.every((word) => text.includes(word));
}
