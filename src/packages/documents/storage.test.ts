import { describe, expect, it } from 'vitest';
import { GW_ANY_VERSION, GwStorageError, isDocumentId } from './storage.ts';

describe('GwStorageError', () => {
	it('is an error with a kind, a message and a cause', () => {
		const cause = new Error('offline');
		const error = new GwStorageError('failed', 'Could not save.', { cause });
		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe('GwStorageError');
		expect(error.kind).toBe('failed');
		expect(error.message).toBe('Could not save.');
		expect(error.cause).toBe(cause);
	});
});

describe('isDocumentId', () => {
	it('follows the pattern of the server API', () => {
		for (const id of ['a', '2026-12-12-hello', 'a.b_c-d', 'A1']) expect(isDocumentId(id)).toBe(true);
		for (const id of ['', '.a', '-a', '_a', 'a b', 'a/b', 'å']) expect(isDocumentId(id)).toBe(false);
	});
});

describe('GW_ANY_VERSION', () => {
	it('is the wildcard of If-Match', () => {
		expect(GW_ANY_VERSION).toBe('*');
	});
});
