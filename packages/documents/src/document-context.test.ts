import { State } from '@gewrit/core';
import type { GwTextInputApi } from '@gewrit/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import { extensions as textarea } from '@gewrit/text/extension';
import { documentKey } from './drafts.ts';
import { extensions as documents } from './extension.ts';
import { TAB_CHANNEL } from './tabs.ts';

const editor = (): GwTextInputApi =>
	({ text: new State('changed'), getText: () => 'changed' }) as unknown as GwTextInputApi;

describe('the document context', () => {
	afterEach(unmountApps);

	it('says in the footer that another tab deleted the document', async () => {
		const app = await mountApp(...textarea, ...fakeStorage().extensions, ...documents);
		await vi.waitFor(() => expect(app.textInput.current.get()).toBeDefined());
		await documentsOf(app).open('notes', 'scratch');
		const other = new BroadcastChannel(TAB_CHANNEL);
		other.postMessage({ type: 'deleted', key: documentKey('notes', 'scratch') });
		await vi.waitFor(() =>
			expect(app.notifications.statuses.get().map((entry) => entry.data.message)).toContain('#doc_deleted_elsewhere'),
		);
		other.close();
	});

	it('provides the document manager, and keeps the page title only while the app is connected', async () => {
		const title = document.title;
		const app = await mountApp(...documents);
		expect(documentsOf(app).dirty.get()).toBe(false);
		app.textInput.current.set(editor());
		expect(document.title).toContain('● ');
		app.remove();
		expect(document.title).toBe(title);
	});

	it('names an unsaved new document', async () => {
		const app = await mountApp(...documents);
		const changed = editor();
		// The terms load lazily.
		await vi.waitFor(() => {
			app.textInput.current.set(undefined);
			app.textInput.current.set(changed);
			expect(document.title).toContain('● New document');
		});
	});
});
