import type { GwContentTypeProperty, GwContentTypeManifest, GwPropertyValueKind } from './types.ts';

const isPlain = (value: unknown): boolean =>
	typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

const DATE = /^\d{4}-\d\d-\d\d$/;
const DATE_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;

/**
 * The value of the front matter as the property editor takes it. `odd` when the editor cannot show it, and then it is
 * left alone. Easy cases are not odd, such as one tag written as text, or a number in quotes.
 */
export function valueFor(
	kind: GwPropertyValueKind | undefined,
	field: GwContentTypeProperty,
	value: unknown,
): { value: unknown; odd?: true } {
	if (value === undefined || value === null) return { value: undefined };
	const odd = { value: undefined, odd: true as const };
	switch (kind) {
		case 'string':
			return isPlain(value) ? { value: String(value) } : odd;
		case 'number': {
			const number = typeof value === 'string' && value.trim() ? Number(value) : value;
			return typeof number === 'number' && Number.isFinite(number) ? { value: number } : odd;
		}
		case 'boolean':
			return typeof value === 'boolean' ? { value } : odd;
		case 'strings': {
			const list = Array.isArray(value) ? value : [value];
			return list.every(isPlain) ? { value: list.map(String) } : odd;
		}
		case 'date':
			return typeof value === 'string' && (field.time ? DATE_TIME : DATE).test(value) ? { value } : odd;
		default:
			return { value };
	}
}

/** The content type of a collection. The first one wins: the registry gives the highest weight first. */
export const contentTypeOf = (
	contentTypes: readonly GwContentTypeManifest[],
	collection: string | undefined,
): GwContentTypeManifest | undefined => contentTypes.find((type) => type.meta.collection === collection);
