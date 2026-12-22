import { State } from '@gewrit/core';
import type { GwEditorApi } from '@gewrit/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentsOf, mountApp, unmountApps } from '../test-utils.ts';
import { extensions as documents } from './index.ts';

const editor = (): GwEditorApi => ({ text: new State('changed'), getText: () => 'changed' }) as unknown as GwEditorApi;

describe('the document context', () => {
	afterEach(unmountApps);

	it('provides the document manager, and keeps the page title only while the app is connected', async () => {
		const title = document.title;
		const app = await mountApp(...documents);
		expect(documentsOf(app).dirty.get()).toBe(false);
		app.editor.current.set(editor());
		expect(document.title).toContain('● ');
		app.remove();
		expect(document.title).toBe(title);
	});

	it('names an unsaved new document', async () => {
		const app = await mountApp(...documents);
		const changed = editor();
		// The terms load lazily.
		await vi.waitFor(() => {
			app.editor.current.set(undefined);
			app.editor.current.set(changed);
			expect(document.title).toContain('● New document');
		});
	});
});
