import { describe, expect, it } from 'vitest';
import type { GwContentTypeProperty } from './types.ts';
import { valueFor } from './values.ts';

const field: GwContentTypeProperty = { key: 'a', label: 'A', propertyEditor: 'x' };
const odd = { value: undefined, odd: true };

describe('valueFor', () => {
	it('takes an empty value as empty, for every kind', () => {
		expect(valueFor('number', field, undefined)).toEqual({ value: undefined });
		expect(valueFor('string', field, null)).toEqual({ value: undefined });
	});

	it('takes the easy cases', () => {
		expect(valueFor('string', field, 2024)).toEqual({ value: '2024' });
		expect(valueFor('number', field, '4')).toEqual({ value: 4 });
		expect(valueFor('boolean', field, false)).toEqual({ value: false });
		expect(valueFor('strings', field, 'meta')).toEqual({ value: ['meta'] });
		expect(valueFor('date', field, '2026-12-28')).toEqual({ value: '2026-12-28' });
		expect(valueFor('date', { ...field, time: true }, '2026-12-28T14:30')).toEqual({ value: '2026-12-28T14:30' });
		expect(valueFor(undefined, field, { a: 1 })).toEqual({ value: { a: 1 } });
	});

	it('finds the values that are odd', () => {
		expect(valueFor('string', field, [1])).toEqual(odd);
		expect(valueFor('number', field, 'great')).toEqual(odd);
		expect(valueFor('number', field, ' ')).toEqual(odd);
		expect(valueFor('boolean', field, 'yes')).toEqual(odd);
		expect(valueFor('strings', field, [{}])).toEqual(odd);
		expect(valueFor('date', field, 'last summer')).toEqual(odd);
		expect(valueFor('date', field, '2026-12-28T14:30')).toEqual(odd);
	});
});
