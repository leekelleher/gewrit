import { describe, expect, it } from 'vitest';
import { formatDateTime } from './format.ts';

// 18-12-2026 at 09:05 in local time.
const date = new Date(2026, 11, 18, 9, 5);

describe('formatDateTime', () => {
	it('writes the date and the 24-hour time, with zeros', () => {
		expect(formatDateTime(date, 'iso', 'en')).toBe('2026-12-18 09:05');
		expect(formatDateTime(new Date(2026, 0, 2, 0, 0), 'iso', 'en')).toBe('2026-01-02 00:00');
	});

	it('writes the date alone', () => {
		expect(formatDateTime(date, 'date', 'en')).toBe('2026-12-18');
	});

	it('follows the culture', () => {
		expect(formatDateTime(date, 'locale', 'da')).toBe(
			new Intl.DateTimeFormat('da', { dateStyle: 'medium', timeStyle: 'short' }).format(date),
		);
		expect(formatDateTime(date, 'locale', 'da')).not.toBe(formatDateTime(date, 'locale', 'en-US'));
	});

	it('writes the iso form for a format it does not know', () => {
		expect(formatDateTime(date, 'unknown', 'en')).toBe('2026-12-18 09:05');
	});
});
