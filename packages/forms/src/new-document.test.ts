import type { GwAnyManifest, GwAppElement } from '@gewrit/core';
import { deepQuery, documentsOf, fakeStorage, mountApp, unmountApps } from '@gewrit/test-utils';
import type { FakeStorage } from '@gewrit/test-utils';
import { extensions as documents } from '@gewrit/documents/extension';
import { extensions as textarea } from '@gewrit/textarea/extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensions as forms } from './extension.ts';
import { defaultsText } from './new-document.ts';

const puzzle: GwAnyManifest = {
	type: 'contentType',
	alias: 'Test.ContentType.Puzzle',
	name: 'Puzzle',
	meta: {
		collection: 'puzzles',
		label: 'jigsaw puzzle',
		icon: 'file',
		body: false,
		fields: [
			{ key: 'title', label: 'title', editor: 'Gw.PropertyEditor.Text' },
			{ key: 'pieces', label: 'pieces', editor: 'Gw.PropertyEditor.Number', default: 1000 },
			{ key: 'started', label: 'started', editor: 'Gw.PropertyEditor.Date', default: 'today' },
		],
	},
};

const COMMAND = 'Gw.Command.Forms.New.Test.ContentType.Puzzle';

let app: GwAppElement;
let storage: FakeStorage;

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(2026, 11, 28, 14, 5));
	storage = fakeStorage();
	storage.store.set('puzzles', new Map());
	app = await mountApp(...textarea, ...storage.extensions, ...documents, ...forms, puzzle);
	await app.entryPoints.start();
	await vi.waitFor(() => expect(app.editor.current.get()).toBeDefined());
});

afterEach(async () => {
	vi.useRealTimers();
	await app.entryPoints.stop();
	unmountApps();
	history.replaceState(null, '', `${location.pathname}${location.search}`);
});

const main = () => app.renderRoot.querySelector('main')!;
const workspace = () => deepQuery(app.shadowRoot!, 'gw-form-workspace');
const input = (label: string) =>
	vi.waitFor(() => {
		const found = deepQuery<HTMLInputElement>(workspace()!.shadowRoot!, `[aria-label="${label}"]`);
		expect(found).not.toBeNull();
		return found!;
	});

describe('the commands for new documents', () => {
	it('starts a document of the content type with its defaults, clean, in the first field', async () => {
		expect(
			app.registry
				.byType('command')
				.get()
				.find((c) => c.alias === COMMAND)?.meta,
		).toEqual({
			label: 'New jigsaw puzzle',
			icon: 'file',
		});
		await app.commands.execute(COMMAND, main());
		const title = await input('title');
		await vi.waitFor(() => expect(title.matches(':focus')).toBe(true));
		expect(documentsOf(app).state.get()).toMatchObject({ collection: 'puzzles' });
		expect(documentsOf(app).text.get()).toBe('---\npieces: 1000\nstarted: 2026-12-28\n---\n');
		expect(documentsOf(app).dirty.get()).toBe(false);
	});

	it('starts another one from a form, in its first field', async () => {
		await app.commands.execute(COMMAND, main());
		(await input('pieces')).focus();
		await app.commands.execute(COMMAND, main());
		const title = await input('title');
		await vi.waitFor(() => expect(title.matches(':focus')).toBe(true));
	});

	it('says so when the open text cannot be kept', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		app.editor.current.get()!.setText('Precious');
		await app.commands.execute(COMMAND, main());
		expect(app.notifications.entries.get()).toHaveLength(1);
		expect(documentsOf(app).text.get()).toBe('Precious');
		full.mockRestore();
	});

	it('does nothing while nothing shows a document', async () => {
		app.editor.current.set(undefined);
		await app.commands.execute(COMMAND, main());
		expect(documentsOf(app).state.get().collection).toBeUndefined();
	});

	it('goes away with its content type', () => {
		const aliases = () =>
			app.registry
				.byType('command')
				.get()
				.map((c) => c.alias);
		expect(aliases()).toContain(COMMAND);
		// Another one that registers leaves it alone.
		app.registry.register({ ...puzzle, alias: 'Test.ContentType.Other' });
		expect(aliases()).toContain(COMMAND);
		app.registry.unregister('Test.ContentType.Puzzle');
		expect(
			app.registry
				.byType('command')
				.get()
				.map((c) => c.alias),
		).not.toContain(COMMAND);
	});
});

describe('defaultsText', () => {
	const types = (fields: object[]) => ({ fields }) as never;

	it('writes the time of a date field that has one', () => {
		expect(defaultsText(types([{ key: 'at', editor: 'Gw.PropertyEditor.Date', time: true, default: 'today' }]))).toBe(
			'---\nat: 2026-12-28T14:05\n---\n',
		);
	});

	it('keeps the word today where the field is no date', () => {
		expect(defaultsText(types([{ key: 'a', editor: 'Gw.PropertyEditor.Text', default: 'today' }]))).toBe(
			'---\na: today\n---\n',
		);
	});
});
