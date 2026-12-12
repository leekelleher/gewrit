import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GwElementManifest } from '../extension-registry/manifest.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { mount, provider, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwExtensionSlotElement } from './extension-slot.element.ts';

function defineItem(): string {
	const tag = uniqueTag('gw-item');
	customElements.define(tag, class extends HTMLElement {});
	return tag;
}

function manifest(alias: string, extra: Partial<GwElementManifest> = {}): GwElementManifest {
	return { type: 'item', alias, name: alias, elementName: defineItem(), ...extra };
}

async function mountSlot(registry: GwExtensionRegistry, attributes: Record<string, string> = { type: 'item' }) {
	const parent = await mount(provider([GW_EXTENSION_REGISTRY_CONTEXT, registry]));
	const slot = new GwExtensionSlotElement();
	for (const [name, value] of Object.entries(attributes)) slot.setAttribute(name, value);
	await mount(slot, parent);
	await settle();
	return slot;
}

const aliases = (slot: GwExtensionSlotElement) =>
	[...slot.shadowRoot!.children].map((el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias);

describe('gw-extension-slot', () => {
	afterEach(() => {
		unmountAll();
		vi.restoreAllMocks();
	});

	it('renders an element for each manifest of its type, in weight order', async () => {
		const registry = new GwExtensionRegistry();
		const [a, b] = [manifest('A'), manifest('B', { weight: 5 })];
		registry.registerMany([a, b, { type: 'other', alias: 'X', name: 'X' }]);
		const slot = await mountSlot(registry);
		expect(aliases(slot)).toEqual(['B', 'A']);
		expect(slot.shadowRoot!.children[0]!.localName).toBe(b.elementName);
	});

	it('renders the default element of a toolbarItem that has no elementName', async () => {
		const registry = new GwExtensionRegistry();
		registry.register({ type: 'toolbarItem', alias: 'Item', name: 'Item', meta: { label: 'Item' } });
		const slot = await mountSlot(registry, { type: 'toolbarItem' });
		expect(slot.shadowRoot!.children[0]!.localName).toBe('gw-toolbar-button');
	});

	it('logs and skips a manifest that has no elementName and no default element', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		registry.register({ type: 'item', alias: 'Bare', name: 'Bare' });
		const slot = await mountSlot(registry);
		expect(slot.shadowRoot!.children).toHaveLength(0);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"Bare"'), expect.any(Error));
	});

	it('renders only the first with `single`', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([manifest('A'), manifest('B', { weight: 5 })]);
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		expect(aliases(slot)).toEqual(['B']);
	});

	it('updates when `single` changes', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([manifest('A'), manifest('B')]);
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		slot.single = false;
		await settle();
		expect(aliases(slot)).toEqual(['A', 'B']);
	});

	it('updates when manifests are added and removed, and keeps existing elements', async () => {
		const registry = new GwExtensionRegistry();
		registry.register(manifest('A'));
		const slot = await mountSlot(registry);
		const first = slot.shadowRoot!.children[0];
		registry.register(manifest('B'));
		await settle();
		expect(aliases(slot)).toEqual(['A', 'B']);
		expect(slot.shadowRoot!.children[0]).toBe(first);
		registry.unregister('A');
		await settle();
		expect(aliases(slot)).toEqual(['B']);
	});

	it('follows a changed type', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([manifest('A'), manifest('B', { type: 'other' })]);
		const slot = await mountSlot(registry);
		slot.type = 'other';
		await settle();
		expect(aliases(slot)).toEqual(['B']);
	});

	it('loads the lazy element before it creates it', async () => {
		const tag = uniqueTag('gw-lazy');
		const load = vi.fn(async () => {
			customElements.define(tag, class extends HTMLElement {});
		});
		const registry = new GwExtensionRegistry();
		const lazy: GwElementManifest = { type: 'item', alias: 'L', name: 'L', elementName: tag, element: load };
		registry.register(lazy);
		const slot = await mountSlot(registry);
		expect(load).toHaveBeenCalledOnce();
		expect(slot.shadowRoot!.children[0]).toBeInstanceOf(customElements.get(tag)!);
	});

	it('logs and skips an element that fails to load', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		registry.registerMany([
			manifest('Bad', {
				element: async () => {
					throw new Error('boom');
				},
			}),
			manifest('Good'),
		]);
		const slot = await mountSlot(registry);
		expect(aliases(slot)).toEqual(['Good']);
		expect(error).toHaveBeenCalledOnce();
	});

	it('ignores a load that a newer change has replaced', async () => {
		let release = () => {};
		const slow = manifest('Slow', {
			element: () => new Promise<void>((resolve) => (release = resolve)),
		});
		const registry = new GwExtensionRegistry();
		registry.register(slow);
		const slot = await mountSlot(registry);
		registry.unregister('Slow');
		registry.register(manifest('Fast'));
		await settle();
		release();
		await settle();
		expect(aliases(slot)).toEqual(['Fast']);
	});

	it('renders nothing without a registry, or without a type', async () => {
		const bare = new GwExtensionSlotElement();
		bare.setAttribute('type', 'item');
		bare.setAttribute('single', '');
		await mount(bare);
		expect(bare.shadowRoot!.children).toHaveLength(0);
		bare.single = false;
		await bare.updateComplete;
		expect(bare.shadowRoot!.children).toHaveLength(0);

		const registry = new GwExtensionRegistry();
		registry.register(manifest('A'));
		const untyped = await mountSlot(registry, {});
		expect(untyped.shadowRoot!.children).toHaveLength(0);
	});
});
