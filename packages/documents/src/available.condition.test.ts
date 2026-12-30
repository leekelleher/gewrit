import type { GwConditionArgs } from '@gewrit/core';
import { State } from '@gewrit/core';
import { describe, expect, it } from 'vitest';
import available from './available.condition.ts';

describe('the condition that a document is available', () => {
	it('is true while something shows the document', () => {
		const view = new State<unknown>(undefined);
		const ctx = { consume: () => ({ view }) } as unknown as GwConditionArgs;
		const seen: boolean[] = [];
		const stop = available(ctx).subscribe((value) => seen.push(value));
		view.set({});
		view.set(undefined);
		stop();
		expect(seen).toEqual([false, true, false]);
	});
});
