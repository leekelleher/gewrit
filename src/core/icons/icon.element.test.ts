import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GwIconsManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { mount, provider, settle, unmountAll } from '../test-utils.ts';
import { loadIcons } from './icon-library.ts';
import { GwIconElement } from './icon.element.ts';

const icons = (alias: string, set: Record<string, string>, weight?: number): GwIconsManifest => ({
	type: 'icons',
	alias,
	name: alias,
	weight,
	icons: async () => ({ default: set }),
});

const svg = (id: string) => `<svg viewBox="0 0 1 1" data-id="${id}"><path d="M0 0h1v1z"/></svg>`;

let registry: GwExtensionRegistry;

beforeEach(() => {
	registry = new GwExtensionRegistry();
});

afterEach(unmountAll);

async function mountIcon(name: string): Promise<GwIconElement> {
	const root = await mount(provider([GW_EXTENSION_REGISTRY_CONTEXT, registry]));
	const icon = new GwIconElement();
	icon.name = name;
	await mount(icon, root);
	await settle();
	await icon.updateComplete;
	return icon;
}

const shown = (icon: GwIconElement) => icon.renderRoot.querySelector('svg')?.dataset.id;

describe('GwIconElement', () => {
	it('shows an icon from a registered set, and hides it from assistive technology', async () => {
		registry.register(icons('Set', { bold: svg('bold') }));
		const icon = await mountIcon('bold');
		expect(shown(icon)).toBe('bold');
		expect(icon.getAttribute('aria-hidden')).toBe('true');
	});

	it('fills an icon, unless its svg has a fill attribute', async () => {
		registry.register(
			icons('Set', {
				filled: svg('filled'),
				stroked: svg('stroked').replace('<svg', '<svg fill="none" stroke="currentColor"'),
			}),
		);
		const fill = async (name: string) =>
			getComputedStyle((await mountIcon(name)).renderRoot.querySelector('svg')!).fill;
		expect(await fill('filled')).not.toBe('none');
		expect(await fill('stroked')).toBe('none');
	});

	it('renders nothing for an unknown name', async () => {
		registry.register(icons('Set', { bold: svg('bold') }));
		const icon = await mountIcon('constructor');
		expect(icon.renderRoot.querySelector('svg')).toBeNull();
	});

	it('lets the higher weight win when two sets have the same name', async () => {
		registry.register(icons('Low', { bold: svg('low'), only: svg('only') }, -1));
		registry.register(icons('High', { bold: svg('high') }, 1));
		expect(shown(await mountIcon('bold'))).toBe('high');
		expect(shown(await mountIcon('only'))).toBe('only');
	});

	it('shows an icon whose set is registered later, and follows a name change', async () => {
		const icon = await mountIcon('a');
		expect(icon.renderRoot.querySelector('svg')).toBeNull();
		registry.register(icons('Set', { a: svg('a'), b: svg('b') }));
		await settle();
		await icon.updateComplete;
		expect(shown(icon)).toBe('a');
		icon.name = 'b';
		await icon.updateComplete;
		expect(shown(icon)).toBe('b');
	});

	it('keeps only the latest result when loads overlap', async () => {
		const icon = await mountIcon('a');
		let release!: () => void;
		registry.register({
			...icons('Slow', { a: svg('slow') }),
			icons: () => new Promise((resolve) => (release = () => resolve({ default: { a: svg('slow') } }))),
		});
		registry.register(icons('Fast', { a: svg('fast') }, 5));
		await settle();
		release();
		await settle();
		await icon.updateComplete;
		expect(shown(icon)).toBe('fast');
	});
});

describe('loadIcons', () => {
	it('loads each set once', async () => {
		const set = vi.fn(async () => ({ default: { a: svg('a') } }));
		const manifest: GwIconsManifest = { type: 'icons', alias: 'Once', name: 'Once', icons: set };
		await loadIcons([manifest]);
		await loadIcons([manifest]);
		expect(set).toHaveBeenCalledTimes(1);
	});

	it('logs a set that fails to load, and keeps the others', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const broken: GwIconsManifest = {
			type: 'icons',
			alias: 'Broken',
			name: 'Broken',
			icons: () => Promise.reject(new Error('offline')),
		};
		expect(await loadIcons([broken, icons('Ok', { a: svg('a') })])).toEqual({ a: svg('a') });
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"Broken"'), expect.any(Error));
		error.mockRestore();
	});
});
