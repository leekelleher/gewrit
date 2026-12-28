import { describe, expect, it } from 'vitest';
import { messageOf } from './actions.ts';

describe('messageOf', () => {
	it('takes the message of an error', () => {
		expect(messageOf(new Error('Nope'))).toBe('Nope');
	});

	it('turns anything else into text', () => {
		expect(messageOf('odd')).toBe('odd');
		expect(messageOf(42)).toBe('42');
	});
});
