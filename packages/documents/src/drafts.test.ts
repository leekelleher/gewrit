import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentKey, listDrafts, newKey, readDraft, removeDraft, writeDraft } from './drafts.ts';

const clear = () =>
	Object.keys(localStorage)
		.filter((key) => key.startsWith('gewrit:draft:'))
		.forEach((key) => localStorage.removeItem(key));

describe('drafts', () => {
	afterEach(() => {
		clear();
		vi.restoreAllMocks();
	});

	it('names the draft of a document by its collection and id, encoded', () => {
		expect(documentKey('my notes', 'a/b')).toBe('gewrit:draft:doc:my%20notes/a%2Fb');
	});

	it('gives every new text a key of its own', () => {
		expect(newKey()).toMatch(/^gewrit:draft:new:[0-9a-f]{32}$/);
		expect(newKey()).not.toBe(newKey());
	});

	it('writes, reads and removes a draft', () => {
		const draft = { text: 'Hello', time: 5, version: '2' };
		expect(writeDraft('gewrit:draft:doc:a/b', draft)).toBe(true);
		expect(readDraft('gewrit:draft:doc:a/b')).toEqual(draft);
		removeDraft('gewrit:draft:doc:a/b');
		expect(readDraft('gewrit:draft:doc:a/b')).toBeUndefined();
	});

	it('takes no draft from a value that is not one', () => {
		for (const value of ['{', 'null', '{"text":1,"time":1}', '{"text":"a"}']) {
			localStorage.setItem('gewrit:draft:new:x', value);
			expect(readDraft('gewrit:draft:new:x')).toBeUndefined();
		}
	});

	it('lists the drafts, newest first, with the document of each', () => {
		writeDraft(documentKey('my notes', 'a/b'), { text: 'doc', time: 1, version: '1' });
		writeDraft('gewrit:draft:new:x', { text: 'new', time: 2 });
		localStorage.setItem('gewrit:draft:new:damaged', '{');
		localStorage.setItem('gewrit:draft:doc:bad', JSON.stringify({ text: 'x', time: 3 }));
		localStorage.setItem('gewrit:draft:doc:%E0%A4%A/b', JSON.stringify({ text: 'x', time: 3 }));
		expect(listDrafts()).toEqual([
			{ key: 'gewrit:draft:new:x', draft: { text: 'new', time: 2 } },
			{
				key: 'gewrit:draft:doc:my%20notes/a%2Fb',
				ref: { collection: 'my notes', id: 'a/b' },
				draft: { text: 'doc', time: 1, version: '1' },
			},
		]);
	});

	it('says when the storage refuses a draft', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		expect(writeDraft('gewrit:draft:new:x', { text: 'a', time: 1 })).toBe(false);
	});
});
