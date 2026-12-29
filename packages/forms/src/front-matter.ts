// The YAML front matter of a document: reads the fields, and changes one of them without touching the other bytes.
import { Document, isAlias, isMap, isScalar, isSeq, parseDocument, Scalar, visit } from 'yaml';
import type { Pair, YAMLMap } from 'yaml';

export interface FrontMatter {
	values: Record<string, unknown>;
	/** The YAML of each value, as it is in the text. */
	raw: Record<string, string>;
	body: string;
}

/** A block between two fences at the start of the text, and one empty line after it. */
const BLOCK = /^(---[ \t]*\r?\n)([\s\S]*?)^((?:---|\.\.\.)[ \t]*(?:\r?\n|$))(\r?\n)?/m;

const DATE = /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/;

interface Parts {
	/** A byte order mark, which some editors write before the text. Empty when there is none. */
	bom: string;
	/** The opening fence. Empty when there is no block. */
	open: string;
	yaml: string;
	close: string;
	/** The empty line between the block and the body. */
	gap: string;
	body: string;
	eol: string;
}

function split(whole: string): Parts {
	const bom = whole.startsWith('\uFEFF') ? '\uFEFF' : '';
	const text = whole.slice(bom.length);
	const match = BLOCK.exec(text);
	const eol = /\r\n/.test(text) ? '\r\n' : '\n';
	if (!match || match.index !== 0) return { bom, open: '', yaml: '', close: '', gap: '', body: text, eol };
	const [block, open, yaml, close, gap = ''] = match as unknown as string[];
	return { bom, open: open!, yaml: yaml!, close: close!, gap, body: text.slice(block!.length), eol };
}

const join = ({ bom, open, yaml, close, gap, body }: Parts): string => bom + open + yaml + close + gap + body;

/** A body without a block that starts like one gets an empty block before it, so that it stays the body. */
function bare(body: string, eol: string): string {
	return split(body).open ? `---${eol}---${eol}${eol}${body}` : body;
}

/** The map of the block, or `null` for a block with no keys. `undefined` when it cannot be edited. */
function parse(yaml: string): YAMLMap<Scalar<string>> | null | undefined {
	const document = parseDocument(yaml);
	if (document.errors.length) return undefined;
	const { contents } = document;
	if (contents === null) return null;
	if (!isMap(contents) || contents.flow) return undefined;
	// A key that is text, with a value: `? key` has no colon to write after.
	if (contents.items.some((pair) => !isScalar(pair.key) || typeof pair.key.value !== 'string' || !pair.value)) {
		return undefined;
	}
	// An alias that names nothing is only found when it is read.
	let broken = false;
	visit(document, {
		Alias: (_key, alias) => {
			if (isAlias(alias) && !alias.resolve(document)) broken = true;
		},
	});
	return broken ? undefined : (contents as YAMLMap<Scalar<string>>);
}

/** Where a pair is in the YAML: from its key to the last character of its value. */
function range(yaml: string, pair: Pair): [number, number] {
	const key = pair.key as Scalar;
	const value = pair.value as Scalar;
	const colon = yaml.indexOf(':', key.range![1]);
	const end = yaml.slice(0, value.range![1]).trimEnd().length;
	return [key.range![0], Math.max(end, colon + 1)];
}

/** The fields and the body of a document. `undefined` when it has front matter that cannot be shown as fields. */
export function readFrontMatter(text: string): FrontMatter | undefined {
	const { yaml, body } = split(text);
	const map = parse(yaml);
	if (map === undefined) return undefined;
	const document = parseDocument(yaml);
	const raw = Object.fromEntries(
		(map?.items ?? []).map((pair) => {
			const [start, end] = range(yaml, pair);
			return [
				pair.key.value,
				yaml.slice(yaml.indexOf(':', start + pair.key.range![1] - pair.key.range![0]) + 1, end).trim(),
			];
		}),
	);
	return { values: (document.toJS() ?? {}) as Record<string, unknown>, raw, body };
}

/** YAML 1.1 readers must not take a text for another type. A date is meant to be one, so it has no quotes. */
const compatOf = (value: unknown) => (typeof value === 'string' && DATE.test(value) ? null : 'yaml-1.1');

/** Can this value be written as it is, without quotes? */
const isPlain = (value: unknown): boolean =>
	new Document(value, { compat: compatOf(value) }).toString({ lineWidth: 0 }).trimEnd() === value;

/** The YAML of one `key: value`, in the style of the value that it replaces. */
function render(key: string, value: unknown, yaml: string, old?: Pair): string {
	const document = new Document<never>(undefined, { compat: compatOf(value) });
	const before = old?.value;
	let node: unknown = document.createNode(value);
	let flowCollectionPadding = false;
	let indentSeq = true;
	if (Array.isArray(value) && isSeq(before)) {
		const seq = before.clone() as typeof before;
		// The comment after the list stays in the text, outside what is replaced.
		seq.comment = undefined;
		// The items that stay keep their quotes and comments.
		seq.items = value.map(
			(item) => before.items.find((entry) => isScalar(entry) && entry.value === item) ?? document.createNode(item),
		);
		node = seq;
		const [start] = before.range!;
		if (before.flow) flowCollectionPadding = yaml.startsWith('[ ', start);
		else {
			const column = start - (yaml.lastIndexOf('\n', start) + 1);
			indentSeq = column > 0;
		}
	} else if (typeof value === 'string' && isScalar(before)) {
		// Quotes that the author chose stay. Quotes that the old value needed go with it.
		const quoted = before.type === Scalar.QUOTE_DOUBLE || before.type === Scalar.QUOTE_SINGLE;
		if (quoted && isPlain(before.value)) {
			(node as Scalar).type = before.type;
		}
	}
	// An alias elsewhere can name the value.
	if (before && !isAlias(before)) (node as Scalar).anchor = (before as Scalar).anchor;
	const map = document.createNode({}) as unknown as YAMLMap;
	map.add(document.createPair(key, node));
	document.contents = map as never;
	return document.toString({ lineWidth: 0, flowCollectionPadding, indentSeq }).trimEnd();
}

/**
 * The text with `key` set to `value`, or without the key when `value` is `undefined`. Only the lines of that key
 * change. A text whose front matter cannot be read stays as it is, and so does one that the change would make unreadable,
 * such as when another key refers to the value that is removed.
 */
export function setField(text: string, key: string, value: unknown): string {
	const next = change(text, key, value);
	return parse(split(next).yaml) === undefined ? text : next;
}

function change(text: string, key: string, value: unknown): string {
	const parts = split(text);
	const map = parse(parts.yaml);
	if (map === undefined) return text;
	const { yaml, eol } = parts;
	const pair = map?.items.find((candidate) => candidate.key.value === key);

	if (value === undefined) {
		if (!pair) return text;
		const [start, end] = range(yaml, pair);
		const next = yaml.indexOf('\n', end);
		const rest = yaml.slice(0, yaml.lastIndexOf('\n', start) + 1) + yaml.slice(next + 1);
		return rest.trim() ? join({ ...parts, yaml: rest }) : parts.bom + bare(parts.body, eol);
	}

	let rendered = render(key, value, yaml, pair);
	if (pair) {
		const [start, end] = range(yaml, pair);
		// A comment after the value stays on its line, so the value has to stay on that line too.
		const line = yaml.slice(end, yaml.indexOf('\n', end));
		// A block also cannot keep empty lines or spaces at its end.
		const trailing = typeof value === 'string' && value.includes('\n') && /\s$/.test(value);
		if (typeof value === 'string' && (trailing || (rendered.includes('\n') && line.includes('#')))) {
			rendered = `${key}: ${JSON.stringify(value)}`;
		}
		const after = yaml.slice(end);
		return join({ ...parts, yaml: yaml.slice(0, start) + rendered.replace(/\n/g, eol) + after });
	}
	const added = rendered.replace(/\n/g, eol) + eol;
	if (parts.open) return join({ ...parts, yaml: yaml + added });
	const fence = `---${eol}`;
	return join({ ...parts, open: fence, yaml: added, close: fence, gap: parts.body ? eol : '' });
}

/** The text with another body. Its line ends become those of the text. */
export function setBody(text: string, body: string): string {
	const parts = split(text);
	const next = { ...parts, body: body.replace(/\r?\n/g, parts.eol) };
	if (!parts.open) return parts.bom + bare(next.body, parts.eol);
	if (!parts.body && body) {
		if (!parts.close.endsWith('\n')) next.close += parts.eol;
		next.gap = parts.eol;
	}
	return join(next);
}
