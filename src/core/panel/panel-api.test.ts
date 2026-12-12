import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GwPanelManifest } from '../extension-registry/manifest-types.ts';
import { GwAppElement } from '../shell/app.element.ts';
import { mount, uniqueTag, unmountAll } from '../test-utils.ts';
import { closePanel, openPanel, togglePanel } from './panel-api.ts';

let app: GwAppElement;
let host: HTMLElement;

beforeEach(async () => {
	app = await mount(new GwAppElement());
	host = document.createElement('button');
	app.shadowRoot!.querySelector('main')!.append(host);

	for (const alias of ['Test.Panel.A', 'Test.Panel.B']) {
		const elementName = uniqueTag('gw-test-panel');
		customElements.define(elementName, class extends HTMLElement {});
		app.registry.register({ type: 'panel', alias, name: alias, elementName });
	}
});

afterEach(unmountAll);

const current = () => app.panels.current.get()?.element as (HTMLElement & { manifest?: GwPanelManifest }) | undefined;

describe('openPanel', () => {
	it('docks the panel element with its manifest, and resolves a handle', async () => {
		const handle = await openPanel(host, 'Test.Panel.A');
		expect(current()?.manifest?.alias).toBe('Test.Panel.A');
		handle.close();
		await handle.closed;
		expect(current()).toBeUndefined();
	});

	it('gives the panel a way to close itself', async () => {
		const handle = await openPanel(host, 'Test.Panel.A');
		(current() as HTMLElement & { panel: { close(): void } }).panel.close();
		await handle.closed;
		expect(current()).toBeUndefined();
	});

	it('replaces the open panel', async () => {
		await openPanel(host, 'Test.Panel.A');
		await openPanel(host, 'Test.Panel.B');
		expect(current()?.manifest?.alias).toBe('Test.Panel.B');
	});

	it('loads the element of the manifest first', async () => {
		const elementName = uniqueTag('gw-lazy-panel');
		app.registry.register({
			type: 'panel',
			alias: 'Test.Panel.Lazy',
			name: 'Lazy',
			elementName,
			element: async () => customElements.define(elementName, class extends HTMLElement {}),
		});
		await openPanel(host, 'Test.Panel.Lazy');
		expect(current()?.localName).toBe(elementName);
	});

	it('rejects for an alias that is not a panel', async () => {
		app.registry.register({ type: 'modal', alias: 'Test.Modal', name: 'Modal', elementName: 'div' });
		await expect(openPanel(host, 'Missing')).rejects.toThrow('"Missing"');
		await expect(openPanel(host, 'Test.Modal')).rejects.toThrow('"Test.Modal"');
	});
});

describe('closePanel', () => {
	it('closes the open panel, and does nothing when none is open', async () => {
		closePanel(host);
		await openPanel(host, 'Test.Panel.A');
		closePanel(host);
		expect(current()).toBeUndefined();
	});
});

describe('togglePanel', () => {
	it('opens a panel, and closes it again', async () => {
		await togglePanel(host, 'Test.Panel.A');
		expect(current()?.manifest?.alias).toBe('Test.Panel.A');
		await togglePanel(host, 'Test.Panel.A');
		expect(current()).toBeUndefined();
	});

	it('switches to another panel instead of closing', async () => {
		await togglePanel(host, 'Test.Panel.A');
		await togglePanel(host, 'Test.Panel.B');
		expect(current()?.manifest?.alias).toBe('Test.Panel.B');
	});

	it('opens a panel when the open panel is not from a manifest', async () => {
		app.panels.open(document.createElement('div'));
		await togglePanel(host, 'Test.Panel.A');
		expect(current()?.manifest?.alias).toBe('Test.Panel.A');
	});
});
