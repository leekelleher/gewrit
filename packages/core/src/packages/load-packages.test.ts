import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwExtensionRegistry } from '../extension-registry/registry.ts';
import { loadPackages } from './load-packages.ts';

const urls: string[] = [];

/** A module served from a blob URL, so the tests need no server. */
function moduleUrl(source: string): string {
	const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
	urls.push(url);
	return url;
}

const pkg = (name: string, ...aliases: string[]) =>
	moduleUrl(
		`export const name = ${JSON.stringify(name)};
		export const extensions = ${JSON.stringify(aliases.map((alias) => ({ type: 'command', alias, name: alias })))};`,
	);

let registry: GwExtensionRegistry;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	registry = new GwExtensionRegistry();
	error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	error.mockRestore();
	for (const url of urls.splice(0)) URL.revokeObjectURL(url);
});

describe('loadPackages', () => {
	it('registers the extensions of every package, in config order', async () => {
		const loaded = await loadPackages(registry, [pkg('a', 'A.1', 'A.2'), pkg('b', 'B.1')]);
		expect(loaded).toEqual(['a', 'b']);
		expect(
			registry
				.byType('command')
				.get()
				.map((manifest) => manifest.alias),
		).toEqual(['A.1', 'A.2', 'B.1']);
		expect(error).not.toHaveBeenCalled();
	});

	it('records the name of the package of each extension', async () => {
		await loadPackages(registry, [pkg('a', 'A.1'), pkg('b', 'B.1')]);
		expect([registry.packageOf('A.1'), registry.packageOf('B.1')]).toEqual(['a', 'b']);
	});

	it('leaves no package name of a package that is rolled back', async () => {
		registry.register({ type: 'command', alias: 'Taken', name: 'Taken' });
		await loadPackages(registry, [pkg('a', 'A.1', 'Taken')]);
		expect(registry.packageOf('A.1')).toBeUndefined();
		expect(registry.packageOf('Taken')).toBeUndefined();
	});

	it('loads nothing from an empty list', async () => {
		expect(await loadPackages(registry, [])).toEqual([]);
	});

	it('logs and skips a package that cannot be imported', async () => {
		const loaded = await loadPackages(registry, ['http://localhost:1/missing.js', pkg('ok', 'Ok.1')]);
		expect(loaded).toEqual(['ok']);
		expect(registry.get('Ok.1')).toBeDefined();
		expect(error).toHaveBeenCalledWith(expect.stringContaining('missing.js'), expect.anything());
	});

	it('reports each package that fails, by its name or else its URL', async () => {
		registry.register({ type: 'command', alias: 'Taken', name: 'Taken' });
		const shapeless = moduleUrl('export const name = "x";');
		const failed: string[] = [];
		await loadPackages(
			registry,
			['http://localhost:1/missing.js', shapeless, pkg('clash', 'Taken'), pkg('ok', 'Ok.1')],
			(which) => failed.push(which),
		);
		expect(failed).toEqual(['http://localhost:1/missing.js', shapeless, 'clash']);
	});

	it('logs and skips a package with the wrong shape', async () => {
		const loaded = await loadPackages(registry, [moduleUrl('export const name = "x";'), pkg('ok', 'Ok.1')]);
		expect(loaded).toEqual(['ok']);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"extensions"'));
	});

	it('skips a package whose manifest is rejected, and keeps none of its extensions', async () => {
		registry.register({ type: 'command', alias: 'Taken', name: 'Taken' });
		const loaded = await loadPackages(registry, [pkg('clash', 'Fresh', 'Taken'), pkg('ok', 'Ok.1')]);
		expect(loaded).toEqual(['ok']);
		expect(registry.get('Fresh')).toBeUndefined();
		expect(registry.get('Ok.1')).toBeDefined();
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"clash"'), expect.any(Error));
	});
});
