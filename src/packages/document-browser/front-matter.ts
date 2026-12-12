/** A piece of text to replace: `text.slice(from, to)` becomes `insert`. */
export interface TextRange {
	from: number;
	to: number;
	insert: string;
}

interface Field {
	/** The value, without quotes. */
	value: string;
	/** Where the value is in the text, quotes included. */
	from: number;
	to: number;
}

type FrontMatter = Partial<Record<'title' | 'date' | 'slug', Field>>;

/** A new document: front matter with the date of today. The caret goes after `title: `. */
export function newDocumentTemplate(date: string): { text: string; caret: number } {
	const text = `---\ntitle: \ndate: ${date}\nslug: \ntags: \n---\n\n`;
	return { text, caret: text.indexOf('title: ') + 'title: '.length };
}

/** Letters that do not break into a base letter and an accent, spelled the Danish way. */
const SPELLINGS: Record<string, string> = { æ: 'ae', ø: 'oe', å: 'aa', ß: 'ss', œ: 'oe' };

export function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/[æøåßœ]/g, (letter) => SPELLINGS[letter]!)
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Read `title`, `date` and `slug` from the front matter: the block between two `---` lines at the start of the text. */
function readFrontMatter(text: string): { fields: FrontMatter; end: number } | undefined {
	const open = /^---[ \t]*\n/.exec(text);
	if (!open) return undefined;
	const start = open[0].length;
	const close = /^---[ \t]*$/m.exec(text.slice(start));
	if (!close) return undefined;
	const block = text.slice(start, start + close.index);

	const fields: FrontMatter = {};
	for (const name of ['title', 'date', 'slug'] as const) {
		const match = new RegExp(`^${name}:([ \\t]*)(.*?)[ \\t]*$`, 'm').exec(block);
		if (!match) continue;
		const from = start + match.index + name.length + 1 + match[1]!.length;
		fields[name] = { value: match[2]!.replace(/^["']|["']$/g, ''), from, to: from + match[2]!.length };
	}
	return { fields, end: start + close.index + close[0].length };
}

/**
 * The id of a new document, from its front matter: the `date` and the `slug` (`2026-12-12-hello`).
 * A `slug:` line with no value takes the slug of the `title`; `edit` writes it into the text.
 * `undefined` when the front matter has no date, no `slug:` line, or a slug that is not `a-z`, `0-9` and hyphens.
 */
export function deriveId(text: string): { id: string; edit?: TextRange } | undefined {
	const { date: dateField, slug: slugField, title } = readFrontMatter(text)?.fields ?? {};
	const date = /^\d{4}-\d{2}-\d{2}/.exec(dateField?.value ?? '')?.[0];
	if (!date || !slugField) return undefined;

	let slug = slugField.value;
	let edit: TextRange | undefined;
	if (!slug) {
		slug = slugify(title?.value ?? '');
		if (!slug) return undefined;
		edit = { from: slugField.from, to: slugField.to, insert: slug };
	}
	if (!/^[a-z0-9-]+$/.test(slug)) return undefined;
	return { id: `${date}-${slug}`, edit };
}

/** A first guess at an id, for the user to correct: the date (if any) and the slug of the title, or of the first line. */
export function suggestId(text: string): string {
	const frontMatter = readFrontMatter(text);
	const body = frontMatter ? text.slice(frontMatter.end) : text;
	const firstLine = body.split('\n').find((line) => line.trim() !== '') ?? '';
	const date = /^\d{4}-\d{2}-\d{2}/.exec(frontMatter?.fields.date?.value ?? '')?.[0];
	const slug = slugify(frontMatter?.fields.title?.value || firstLine);
	return [date, slug].filter(Boolean).join('-');
}
