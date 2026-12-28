import { afterEach, describe, expect, it } from 'vitest';
import { mount, provider, unmountAll } from '../test-utils.ts';
import { createGwContext } from './context.ts';
import { consumeOnce } from './consume-once.ts';

const TEST_CONTEXT = createGwContext<{ n: number }>('Gw.Context.Test');

afterEach(unmountAll);

describe('consumeOnce', () => {
	it('reads the value from the nearest provider', async () => {
		const value = { n: 1 };
		const host = await mount(provider([TEST_CONTEXT, value]));
		const child = document.createElement('div');
		host.append(child);
		expect(consumeOnce(child, TEST_CONTEXT)).toBe(value);
	});

	it('throws when nothing provides the context', async () => {
		const orphan = await mount(document.createElement('div'));
		expect(() => consumeOnce(orphan, TEST_CONTEXT)).toThrow('Gw.Context.Test');
	});
});
