import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import type { GwModalManifest } from '../extension-registry/manifest-types.ts';
import { GwAppElement } from '../app/app.element.ts';
import { appHost, mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { findModal, GwModalToken, isModalOpen, openModal } from './open-modal.ts';
import type { GwModalHandle } from './open-modal.ts';

interface TestModal extends HTMLElement {
	data?: { question: string };
	modal?: GwModalHandle<boolean>;
	manifest?: GwModalManifest;
}

const CONFIRM = new GwModalToken<{ question: string }, boolean>('Test.Modal.Confirm');
const TOP = new GwModalToken('Test.Modal.Top', { layout: 'top' });
const LIGHT = new GwModalToken('Test.Modal.Light', { layout: 'top', lightDismiss: true });

let app: GwAppElement;
let host: HTMLElement;

beforeEach(async () => {
	app = await mount(new GwAppElement());
	host = document.createElement('button');
	appHost(app).append(host);

	const elementName = uniqueTag('gw-test-modal');
	customElements.define(elementName, class extends HTMLElement {});
	app.registry.registerMany([
		{ type: 'modal', alias: CONFIRM.alias, name: 'Confirm', elementName },
		{ type: 'modal', alias: TOP.alias, name: 'Top', elementName },
		{ type: 'modal', alias: LIGHT.alias, name: 'Light', elementName },
	]);
});

afterEach(unmountAll);

const open = () => app.modals.entries.get();

describe('GwModalToken', () => {
	it('carries its alias and its defaults', () => {
		// The name of a dialog comes from its manifest, not from a token.
		// @ts-expect-error `label` is not an option of a token.
		new GwModalToken('Test.Modal.Labelled', { label: 'Ignored' });
		expect(CONFIRM.alias).toBe('Test.Modal.Confirm');
		expect(CONFIRM.defaults).toEqual({});
		expect(TOP.defaults).toEqual({ layout: 'top' });
	});
});

describe('openModal', () => {
	it('opens the modal element with its data, its manifest and a close function', async () => {
		const result = openModal(host, CONFIRM, { question: 'Sure?' });
		await settle();
		expect(open()).toHaveLength(1);
		const element = open()[0]!.element as TestModal;
		expect(element.data).toEqual({ question: 'Sure?' });
		expect(element.manifest?.alias).toBe(CONFIRM.alias);

		element.modal!.close(true);
		expect(await result).toBe(true);
		expect(open()).toHaveLength(0);
	});

	it('types the result by the token', () => {
		expectTypeOf(openModal(host, CONFIRM, { question: '' }).catch(() => undefined)).toEqualTypeOf<
			Promise<boolean | undefined>
		>();
		open();
	});

	it('resolves to undefined when the modal is dismissed', async () => {
		const result = openModal(host, CONFIRM, { question: 'Sure?' });
		await settle();
		open()[0]!.close();
		expect(await result).toBeUndefined();
	});

	it('uses the layout of the token', async () => {
		void openModal(host, TOP);
		await settle();
		expect(open()[0]!.layout).toBe('top');
		void openModal(host, CONFIRM, { question: '' });
		await settle();
		expect(open()[1]!.layout).toBe('dialog');
	});

	it('lets a click outside close the modal when the token says so', async () => {
		void openModal(host, CONFIRM, { question: '' });
		await settle();
		expect(open()[0]!.lightDismiss).toBe(false);
		void openModal(host, LIGHT);
		await settle();
		expect(open()[1]!.lightDismiss).toBe(true);
		expect(open()[1]!.layout).toBe('top');
	});

	it('names the dialog after the label of the manifest, or else its name', async () => {
		const elementName = uniqueTag('gw-labelled-modal');
		customElements.define(elementName, class extends HTMLElement {});
		app.registry.registerMany([
			{ type: 'modal', alias: 'Test.Modal.Labelled', name: 'Name', elementName, meta: { label: '#gw_cancel' } },
		]);
		void openModal(host, new GwModalToken('Test.Modal.Labelled'));
		await settle();
		expect(open()[0]!.label).toBe('#gw_cancel');
		void openModal(host, CONFIRM, { question: '' });
		await settle();
		expect(open()[1]!.label).toBe('Confirm');
	});

	it('loads the element of the manifest first', async () => {
		const elementName = uniqueTag('gw-lazy-modal');
		app.registry.register({
			type: 'modal',
			alias: 'Test.Modal.Lazy',
			name: 'Lazy',
			elementName,
			element: async () => customElements.define(elementName, class extends HTMLElement {}),
		});
		void openModal(host, new GwModalToken('Test.Modal.Lazy'));
		await settle();
		expect(open()[0]!.element.localName).toBe(elementName);
	});

	it('rejects for an alias that is not a modal', async () => {
		app.registry.register({ type: 'editorEngine', alias: 'Test.Editor', name: 'Editor', elementName: 'div' });
		await expect(openModal(host, new GwModalToken('Missing'))).rejects.toThrow('"Missing"');
		await expect(openModal(host, new GwModalToken('Test.Editor'))).rejects.toThrow('"Test.Editor"');
	});

	it('rejects when the host is outside the app', async () => {
		await expect(openModal(document.createElement('div'), CONFIRM, { question: '' })).rejects.toThrow(
			'Nothing provides',
		);
	});
});

describe('isModalOpen', () => {
	it('tells whether any modal is open, and whether the one with an alias is', async () => {
		expect(isModalOpen(host)).toBe(false);
		expect(isModalOpen(host, CONFIRM.alias)).toBe(false);
		void openModal(host, CONFIRM, { question: '' });
		await settle();
		expect(isModalOpen(host)).toBe(true);
		expect(isModalOpen(host, CONFIRM.alias)).toBe(true);
		expect(isModalOpen(host, LIGHT.alias)).toBe(false);
		open()[0]!.close();
		expect(isModalOpen(host)).toBe(false);
	});

	it('counts a modal that was opened without an alias, as any modal only', () => {
		app.modals.open(document.createElement('div'));
		expect(isModalOpen(host)).toBe(true);
		expect(isModalOpen(host, CONFIRM.alias)).toBe(false);
	});

	it('rejects when the host is outside the app', () => {
		expect(() => isModalOpen(document.createElement('div'))).toThrow('Nothing provides');
	});
});

describe('findModal', () => {
	it('gives the newest open modal with the alias', async () => {
		void openModal(host, CONFIRM, { question: 'first' });
		await settle();
		void openModal(host, CONFIRM, { question: 'second' });
		await settle();
		expect(findModal(host, CONFIRM.alias)).toBe(open()[1]);
		expect(findModal(host, 'Missing')).toBeUndefined();
	});
});
