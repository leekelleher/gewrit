import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GwSlotItemManifest } from '../extension-registry/manifest.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { State } from '../state/state.ts';
import { mount, provider, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwExtensionSlotElement } from './extension-slot.element.ts';

function defineItem(): string {
	const tag = uniqueTag('gw-item');
	customElements.define(tag, class extends HTMLElement {});
	return tag;
}

function manifest(alias: string, extra: Partial<GwSlotItemManifest> = {}): GwSlotItemManifest {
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
	[...slot.shadowRoot!.children].map((el) => (el as HTMLElement & { manifest: GwSlotItemManifest }).manifest.alias);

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

	it('shows the next one with `single` when the first does not load, and tries it again later', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		let broken = true;
		const first = manifest('A', {
			weight: 5,
			element: async () => {
				if (broken) throw new Error('offline');
			},
		});
		const next = manifest('B');
		registry.registerMany([first, next]);
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		expect(aliases(slot)).toEqual(['B']);
		broken = false;
		registry.unregister('A');
		await settle();
		registry.register(first);
		await settle();
		expect(aliases(slot)).toEqual(['A']);
	});

	it('keeps the newer one with `single` when an older one loads late', async () => {
		const registry = new GwExtensionRegistry();
		let finish!: () => void;
		const loading = new Promise<void>((resolve) => (finish = resolve));
		registry.register(manifest('Slow', { element: () => loading }));
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		registry.register(manifest('Fast', { weight: 5 }));
		await settle();
		finish();
		await settle();
		expect(aliases(slot)).toEqual(['Fast']);
	});

	it('is empty with `single` when none loads', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const registry = new GwExtensionRegistry();
		registry.register({ type: 'item', alias: 'Bare', name: 'Bare' });
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		expect(aliases(slot)).toEqual([]);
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
		const lazy: GwSlotItemManifest = { type: 'item', alias: 'L', name: 'L', elementName: tag, element: load };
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

	describe('conditions', () => {
		function withFlag(registry: GwExtensionRegistry): State<boolean> {
			const flag = new State(true);
			registry.register({
				type: 'condition',
				alias: 'Test.Flag',
				name: 'Flag',
				api: async () => ({ default: () => flag }),
			});
			return flag;
		}

		it('leaves out a manifest until its conditions are true, and takes it out when they turn false', async () => {
			const registry = new GwExtensionRegistry();
			const flag = withFlag(registry);
			flag.set(false);
			registry.registerMany([manifest('Always'), manifest('Sometimes', { conditions: [{ alias: 'Test.Flag' }] })]);
			const slot = await mountSlot(registry);
			expect(aliases(slot)).toEqual(['Always']);
			flag.set(true);
			await settle();
			expect(aliases(slot)).toEqual(['Always', 'Sometimes']);
			flag.set(false);
			await settle();
			expect(aliases(slot)).toEqual(['Always']);
		});

		it('gives the conditions the slot as host, so they can reach the contexts', async () => {
			const registry = new GwExtensionRegistry();
			let consumed: unknown;
			registry.register({
				type: 'condition',
				alias: 'Test.Context',
				name: 'Context',
				api: async () => ({
					default: ({ consume }) => {
						consumed = consume(GW_EXTENSION_REGISTRY_CONTEXT);
						return new State(true);
					},
				}),
			});
			registry.register(manifest('A', { conditions: [{ alias: 'Test.Context' }] }));
			const slot = await mountSlot(registry);
			expect(consumed).toBe(registry);
			expect(aliases(slot)).toEqual(['A']);
		});

		it('picks the first manifest whose conditions are true with `single`', async () => {
			const registry = new GwExtensionRegistry();
			const flag = withFlag(registry);
			flag.set(false);
			registry.registerMany([
				manifest('First', { weight: 5, conditions: [{ alias: 'Test.Flag' }] }),
				manifest('Second'),
			]);
			const slot = await mountSlot(registry, { type: 'item', single: '' });
			expect(aliases(slot)).toEqual(['Second']);
			flag.set(true);
			await settle();
			expect(aliases(slot)).toEqual(['First']);
		});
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

describe('gw-extension-slot, groups', () => {
	afterEach(unmountAll);

	const groups = (slot: GwExtensionSlotElement) => [
		...slot.shadowRoot!.querySelectorAll<HTMLElement>('[role="group"]'),
	];
	const inside = (element: Element) =>
		[...element.children].map((el) => (el as HTMLElement & { manifest: GwSlotItemManifest }).manifest.alias);
	const grouped = (alias: string, extra: Partial<GwSlotItemManifest> = {}) =>
		Object.assign(manifest(alias, extra), { group: 'Test.Group' });
	const group = (label?: string) => ({ type: 'group', alias: 'Test.Group', name: 'By name', meta: { label } });

	it('wraps the items of a group, with its label as the accessible name', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([group('Formatting'), manifest('A', { weight: 5 }), grouped('B'), grouped('C')]);
		const slot = await mountSlot(registry);
		expect(groups(slot)).toHaveLength(1);
		expect(groups(slot)[0]!.ariaLabel).toBe('Formatting');
		expect(inside(groups(slot)[0]!)).toEqual(['B', 'C']);
		expect([...slot.shadowRoot!.children].map((el) => el.getAttribute('role'))).toEqual([null, 'group']);
	});

	it('uses the name of a group without a label', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([group(), grouped('A')]);
		expect(groups(await mountSlot(registry))[0]!.ariaLabel).toBe('By name');
	});

	it('takes a group that registers late, and keeps the elements', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([grouped('A'), manifest('B')]);
		const slot = await mountSlot(registry);
		expect(groups(slot)).toHaveLength(0);
		const before = slot.shadowRoot!.children[0];
		registry.register(group());
		await settle();
		await slot.updateComplete;
		expect(groups(slot)[0]!.children[0]).toBe(before);
		registry.unregister('Test.Group');
		await settle();
		await slot.updateComplete;
		expect(aliases(slot)).toEqual(['A', 'B']);
		expect(slot.shadowRoot!.children[0]).toBe(before);
	});

	it('does not show a group of hidden items', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([group(), grouped('A')]);
		const slot = await mountSlot(registry);
		const wrapper = groups(slot)[0]!;
		expect(getComputedStyle(wrapper).display).not.toBe('none');
		(wrapper.children[0] as HTMLElement).hidden = true;
		expect(getComputedStyle(wrapper).display).toBe('none');
	});

	it('ignores groups with `single`', async () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([group(), grouped('A')]);
		const slot = await mountSlot(registry, { type: 'item', single: '' });
		expect(aliases(slot)).toEqual(['A']);
	});
});
