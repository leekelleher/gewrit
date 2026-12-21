import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import type { GwModalManifest } from '../extension-registry/manifest-types.ts';
import { GwAppElement } from '../app/app.element.ts';
import { mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwModalToken, openModal } from './open-modal.ts';
import type { GwModalContext } from './open-modal.ts';

interface TestModal extends HTMLElement {
	data?: { question: string };
	modal?: GwModalContext<boolean>;
	manifest?: GwModalManifest;
}

const CONFIRM = new GwModalToken<{ question: string }, boolean>('Test.Modal.Confirm');
const DRAWER = new GwModalToken('Test.Modal.Drawer', { layout: 'drawer' });
const LIGHT = new GwModalToken('Test.Modal.Light', { layout: 'top', lightDismiss: true });

let app: GwAppElement;
let host: HTMLElement;

beforeEach(async () => {
	app = await mount(new GwAppElement());
	host = document.createElement('button');
	app.shadowRoot!.querySelector('main')!.append(host);

	const elementName = uniqueTag('gw-test-modal');
	customElements.define(elementName, class extends HTMLElement {});
	app.registry.registerMany([
		{ type: 'modal', alias: CONFIRM.alias, name: 'Confirm', elementName },
		{ type: 'modal', alias: DRAWER.alias, name: 'Drawer', elementName },
		{ type: 'modal', alias: LIGHT.alias, name: 'Light', elementName },
	]);
});

afterEach(unmountAll);

const open = () => app.modals.entries.get();

describe('GwModalToken', () => {
	it('carries its alias and its defaults', () => {
		expect(CONFIRM.alias).toBe('Test.Modal.Confirm');
		expect(CONFIRM.defaults).toEqual({});
		expect(DRAWER.defaults).toEqual({ layout: 'drawer' });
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
		void openModal(host, DRAWER);
		await settle();
		expect(open()[0]!.layout).toBe('drawer');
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
		app.registry.register({ type: 'panel', alias: 'Test.Panel', name: 'Panel', elementName: 'div' });
		await expect(openModal(host, new GwModalToken('Missing'))).rejects.toThrow('"Missing"');
		await expect(openModal(host, new GwModalToken('Test.Panel'))).rejects.toThrow('"Test.Panel"');
	});

	it('rejects when the host is outside the app', async () => {
		await expect(openModal(document.createElement('div'), CONFIRM, { question: '' })).rejects.toThrow(
			'Nothing provides',
		);
	});
});
