import { describe, expect, it } from 'vitest';
import { deferred } from './overlay.ts';

describe('deferred', () => {
	it('settles the promise with the resolved value', async () => {
		const { promise, resolve } = deferred<string>();
		resolve('done');
		expect(await promise).toBe('done');
	});

	it('settles with undefined when no value is given', async () => {
		const { promise, resolve } = deferred<string>();
		resolve();
		expect(await promise).toBeUndefined();
	});
});
