import type { GwAppElement, GwConditionContext } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/textarea/extension';
import { extensions as documents } from './extension.ts';
import saved from './saved.condition.ts';

let app: GwAppElement;

beforeEach(async () => {
	app = await mountApp(...textarea, ...fakeStorage().extensions, ...documents);
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
});

afterEach(() => {
	unmountApps();
});

describe('the condition that a saved document is open', () => {
	it('is true only while the document that is open has an id', async () => {
		const condition = saved({
			host: app,
			consume: () => documentsOf(app),
			config: {},
		} as unknown as GwConditionContext);
		const seen: boolean[] = [];
		const stop = condition.subscribe((value) => seen.push(value));
		expect(condition.get()).toBe(false);
		await documentsOf(app).open('notes', 'scratch');
		expect(condition.get()).toBe(true);
		documentsOf(app).newDocument('notes', 'text');
		expect(condition.get()).toBe(false);
		stop();
		expect(seen).toEqual([false, true, false]);
	});
});
