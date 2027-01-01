import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Observable } from '../state/observable.ts';
import type { GwManifest } from './manifest.ts';
import type { GwCommandManifest } from './manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from './registry.ts';

const manifest = (alias: string, type = 'toolbarItem', weight?: number): GwManifest => ({
	type,
	alias,
	name: alias,
	weight,
});

describe('GwExtensionRegistry', () => {
	it('finds a registered manifest by alias', () => {
		const registry = new GwExtensionRegistry();
		const a = manifest('A');
		registry.register(a);
		expect(registry.get('A')).toBe(a);
		expect(registry.get('missing')).toBeUndefined();
	});

	it('rejects a manifest without a type or alias', () => {
		const registry = new GwExtensionRegistry();
		expect(() => registry.register(undefined as unknown as GwManifest)).toThrow('"type"');
		expect(() => registry.register({ alias: 'A', name: 'A' } as GwManifest)).toThrow('"type"');
		expect(() => registry.register({ type: 't', name: 'A' } as GwManifest)).toThrow('"alias"');
		expect(() => registry.register({ type: 't', alias: '', name: 'A' })).toThrow('"alias"');
	});

	it('rejects a duplicate alias', () => {
		const registry = new GwExtensionRegistry();
		registry.register(manifest('A'));
		expect(() => registry.register(manifest('A', 'other'))).toThrow('"A" is already registered');
	});

	it('registers many manifests', () => {
		const registry = new GwExtensionRegistry();
		registry.registerMany([manifest('A'), manifest('B')]);
		expect(
			registry
				.byType('toolbarItem')
				.get()
				.map((m) => m.alias),
		).toEqual(['A', 'B']);
	});

	it('unregisters a manifest', () => {
		const registry = new GwExtensionRegistry();
		registry.register(manifest('A'));
		expect(registry.unregister('A')).toBe(true);
		expect(registry.get('A')).toBeUndefined();
		expect(registry.unregister('A')).toBe(false);
	});

	describe('byType', () => {
		it('returns only manifests of the type', () => {
			const registry = new GwExtensionRegistry();
			registry.registerMany([manifest('A', 'x'), manifest('B', 'y'), manifest('C', 'x')]);
			expect(
				registry
					.byType('x')
					.get()
					.map((m) => m.alias),
			).toEqual(['A', 'C']);
		});

		it('sorts by weight, highest first, then by registration order', () => {
			const registry = new GwExtensionRegistry();
			registry.registerMany([
				manifest('A'),
				manifest('B', 'toolbarItem', 10),
				manifest('C'),
				manifest('D', 'toolbarItem', -1),
			]);
			expect(
				registry
					.byType('toolbarItem')
					.get()
					.map((m) => m.alias),
			).toEqual(['B', 'A', 'C', 'D']);
		});

		it('notifies when a manifest of the type is added or removed', () => {
			const registry = new GwExtensionRegistry();
			const observer = vi.fn();
			registry.byType('x').subscribe(observer, { immediate: false });
			registry.register(manifest('A', 'x'));
			expect(observer).toHaveBeenCalledTimes(1);
			registry.unregister('A');
			expect(observer).toHaveBeenCalledTimes(2);
		});

		it('does not notify for a change to another type', () => {
			const registry = new GwExtensionRegistry();
			const observer = vi.fn();
			registry.byType('x').subscribe(observer, { immediate: false });
			registry.register(manifest('A', 'y'));
			expect(observer).not.toHaveBeenCalled();
		});
	});

	it('gives every manifest, of every type, in the order of registration', () => {
		const registry = new GwExtensionRegistry();
		const seen: string[][] = [];
		registry.all().subscribe((manifests) => seen.push(manifests.map((m) => m.alias)));
		registry.register(manifest('B', 'y'));
		registry.register(manifest('A', 'x', 10));
		registry.unregister('B');
		expect(seen).toEqual([[], ['B'], ['B', 'A'], ['A']]);
	});

	it('remembers the package of a manifest, until it is unregistered', () => {
		const registry = new GwExtensionRegistry();
		registry.register(manifest('A'), 'Letters');
		registry.register(manifest('B'));
		expect(registry.packageOf('A')).toBe('Letters');
		expect(registry.packageOf('B')).toBeUndefined();
		registry.unregister('A');
		registry.register(manifest('A'));
		expect(registry.packageOf('A')).toBeUndefined();
	});

	it('types byType() by the manifest type map, and by an explicit type argument for other types', () => {
		const registry = new GwExtensionRegistry();
		expectTypeOf(registry.byType('command')).toEqualTypeOf<Observable<readonly GwCommandManifest[]>>();
		expectTypeOf(registry.byType<GwCommandManifest>('custom')).toEqualTypeOf<
			Observable<readonly GwCommandManifest[]>
		>();
		expectTypeOf(registry.byType('custom')).toEqualTypeOf<Observable<readonly GwManifest[]>>();
	});

	it('has a context token', () => {
		expect(GW_EXTENSION_REGISTRY_CONTEXT).toBe('Gw.Context.ExtensionRegistry');
	});
});
