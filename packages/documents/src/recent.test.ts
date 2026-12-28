import type { GwAppElement } from '@gewrit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/textarea/extension';
import { extensions as documents } from './extension.ts';
import { RECENT_KEY, RECENT_LIMIT, readRecent, remember } from './recent.ts';

const stored = () => JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null');

beforeEach(() => localStorage.removeItem(RECENT_KEY));
afterEach(() => localStorage.removeItem(RECENT_KEY));

describe('readRecent', () => {
	it('is empty when nothing was kept', () => {
		expect(readRecent()).toEqual([]);
	});

	it('reads the list', () => {
		localStorage.setItem(RECENT_KEY, JSON.stringify([{ collection: 'blog', id: 'a' }]));
		expect(readRecent()).toEqual([{ collection: 'blog', id: 'a' }]);
	});

	it('is empty for text that is not JSON, and for JSON that is not a list', () => {
		localStorage.setItem(RECENT_KEY, '{');
		expect(readRecent()).toEqual([]);
		localStorage.setItem(RECENT_KEY, '{"collection":"blog","id":"a"}');
		expect(readRecent()).toEqual([]);
	});

	it('leaves out entries that are not a collection and an id', () => {
		localStorage.setItem(
			RECENT_KEY,
			JSON.stringify([
				null,
				'blog/a',
				{ collection: 'blog' },
				{ collection: 1, id: 'a' },
				{ collection: 'blog', id: '' },
				{ collection: 'blog', id: 'b' },
			]),
		);
		expect(readRecent()).toEqual([{ collection: 'blog', id: 'b' }]);
	});

	it('reads no more than the limit', () => {
		const many = Array.from({ length: RECENT_LIMIT + 5 }, (_, index) => ({ collection: 'blog', id: `d${index}` }));
		localStorage.setItem(RECENT_KEY, JSON.stringify(many));
		expect(readRecent()).toHaveLength(RECENT_LIMIT);
	});

	it('is empty when the storage cannot be read', () => {
		const storage = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {},
		};
		expect(readRecent(storage)).toEqual([]);
	});
});

describe('remember', () => {
	it('puts a document first, and lists it once', () => {
		remember({ collection: 'blog', id: 'a' });
		remember({ collection: 'notes', id: 'b' });
		remember({ collection: 'blog', id: 'a' });
		expect(stored()).toEqual([
			{ collection: 'blog', id: 'a' },
			{ collection: 'notes', id: 'b' },
		]);
	});

	it('keeps the same id of another collection apart', () => {
		remember({ collection: 'blog', id: 'a' });
		remember({ collection: 'notes', id: 'a' });
		expect(stored()).toHaveLength(2);
	});

	it('drops the oldest documents past the limit', () => {
		for (let index = 0; index < RECENT_LIMIT + 2; index++) remember({ collection: 'blog', id: `d${index}` });
		expect(stored()).toHaveLength(RECENT_LIMIT);
		expect(stored()[0]).toEqual({ collection: 'blog', id: `d${RECENT_LIMIT + 1}` });
	});

	it('does not fail when the storage cannot be written', () => {
		const storage = {
			getItem: () => null,
			setItem: () => {
				throw new Error('full');
			},
		};
		expect(() => remember({ collection: 'blog', id: 'a' }, storage)).not.toThrow();
	});
});

describe('the recent entry point', () => {
	let app: GwAppElement;

	beforeEach(async () => {
		app = await mountApp(...textarea, ...fakeStorage().extensions, ...documents);
		await app.entryPoints.start();
		await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
	});

	afterEach(async () => {
		await app.entryPoints.stop();
		unmountApps();
		history.replaceState(null, '', `${location.pathname}${location.search}`);
	});

	it('remembers the documents that are opened, newest first, and not a new one', async () => {
		expect(stored()).toBeNull();
		await documentsOf(app).open('blog', '2008-03-09-an-old-post');
		await documentsOf(app).open('notes', 'scratch');
		documentsOf(app).newDocument('blog', 'text');
		expect(stored()).toEqual([
			{ collection: 'notes', id: 'scratch' },
			{ collection: 'blog', id: '2008-03-09-an-old-post' },
		]);
	});

	it('remembers a document that is saved for the first time', async () => {
		documentsOf(app).newDocument('notes', 'A note');
		await documentsOf(app).save({ id: 'a-note' });
		expect(stored()).toEqual([{ collection: 'notes', id: 'a-note' }]);
	});
});
