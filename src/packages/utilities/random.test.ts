import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomInt } from './random.ts';

afterEach(() => vi.restoreAllMocks());

describe('randomInt', () => {
	it('gives whole numbers from 0 up to, but not including, the maximum', () => {
		for (let run = 0; run < 200; run++) {
			const value = randomInt(7);
			expect(Number.isInteger(value)).toBe(true);
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThan(7);
		}
	});

	it('gives 0 when the maximum is 1', () => {
		expect(randomInt(1)).toBe(0);
	});

	it('reaches every number', () => {
		const seen = new Set<number>();
		for (let run = 0; run < 500; run++) seen.add(randomInt(4));
		expect([...seen].sort()).toEqual([0, 1, 2, 3]);
	});

	it('throws away values that would make some numbers more likely', () => {
		// For a maximum of 3, 2^32 is not a multiple of 3: 4294967295 would make 0 more likely than 1 and 2.
		const values = [0xffffffff, 0xffffffff, 5];
		const read = vi.spyOn(crypto, 'getRandomValues').mockImplementation(((buffer: Uint32Array) => {
			buffer[0] = values.shift()!;
			return buffer;
		}) as typeof crypto.getRandomValues);
		expect(randomInt(3)).toBe(2);
		expect(read).toHaveBeenCalledTimes(3);
	});
});
