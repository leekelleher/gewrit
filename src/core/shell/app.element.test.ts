import { afterEach, describe, expect, it } from 'vitest';
import type { GwElementManifest } from '../extension-registry/manifest.ts';
import { mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwAppElement } from './app.element.ts';

function item(alias: string, type: string, weight = 0): GwElementManifest {
	const elementName = uniqueTag('gw-item');
	customElements.define(elementName, class extends HTMLElement {});
	return { type, alias, name: alias, elementName, weight };
}

describe('gw-app', () => {
	afterEach(unmountAll);

	it('renders a toolbar with a labelled nav', async () => {
		const app = await mount(new GwAppElement());
		expect(app.shadowRoot!.querySelector('header nav#toolbar')?.getAttribute('aria-label')).toBe('Toolbar');
	});

	it('fills the toolbar and the editor from registered manifests', async () => {
		const app = await mount(new GwAppElement());
		app.registry.registerMany([
			item('Toolbar.Low', 'toolbarItem'),
			item('Toolbar.High', 'toolbarItem', 10),
			item('Editor.One', 'editor', 1),
			item('Editor.Two', 'editor'),
		]);
		await settle();
		const slotItems = (selector: string) =>
			[...app.shadowRoot!.querySelector(selector)!.shadowRoot!.children].map(
				(el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias,
			);
		expect(slotItems('nav gw-extension-slot')).toEqual(['Toolbar.High', 'Toolbar.Low']);
		expect(slotItems('main gw-extension-slot')).toEqual(['Editor.One']);
	});

	it('opens modals in the modal host', async () => {
		const app = await mount(new GwAppElement());
		app.modals.open(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-modal-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('dialog[open]')).toHaveLength(1);
	});

	it('docks a panel and shrinks the editor beside it', async () => {
		const app = await mount(new GwAppElement());
		const main = app.shadowRoot!.querySelector('main')!;
		const before = main.offsetWidth;
		app.panels.open(document.createElement('div'));
		await app.shadowRoot!.querySelector('gw-panel-host')!.updateComplete;
		expect(main.offsetWidth).toBeLessThan(before);
	});

	it('shows notifications in the notification host', async () => {
		const app = await mount(new GwAppElement());
		app.notifications.add(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-notification-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(1);
	});
});
