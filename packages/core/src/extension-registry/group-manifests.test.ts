import { describe, expect, it } from 'vitest';
import { groupManifests } from './group-manifests.ts';
import type { GwGroupable, GwManifest } from './manifest.ts';
import type { GwGroupManifest } from './manifest-types.ts';

const item = (alias: string, weight?: number, group?: string): GwManifest & GwGroupable => ({
	type: 'item',
	alias,
	name: alias,
	weight,
	group,
});
const group = (alias: string, weight?: number): GwGroupManifest => ({ type: 'group', alias, name: alias, weight });

const shape = (sections: ReturnType<typeof groupManifests>) =>
	sections.map((section) => [section.group?.alias, section.manifests.map((manifest) => manifest.alias)]);

describe('groupManifests', () => {
	it('gives each manifest without a group a section of its own', () => {
		expect(shape(groupManifests([item('A'), item('B')], []))).toEqual([
			[undefined, ['A']],
			[undefined, ['B']],
		]);
	});

	it('places a group by its own weight, among the manifests without one', () => {
		const manifests = [item('Name', 100), item('A', 10, 'G'), item('B', 0, 'G'), item('Status', -100)];
		expect(shape(groupManifests(manifests, [group('G', 50)]))).toEqual([
			[undefined, ['Name']],
			['G', ['A', 'B']],
			[undefined, ['Status']],
		]);
		expect(shape(groupManifests(manifests, [group('G', -200)])).at(-1)).toEqual(['G', ['A', 'B']]);
	});

	it('keeps the order of first appearance for equal weights', () => {
		const manifests = [item('A', 0, 'One'), item('B', 0, 'Two'), item('C'), item('D', 0, 'One')];
		expect(shape(groupManifests(manifests, [group('Two'), group('One')]))).toEqual([
			['One', ['A', 'D']],
			['Two', ['B']],
			[undefined, ['C']],
		]);
	});

	it('takes an unknown group as no group', () => {
		expect(shape(groupManifests([item('A', 0, 'Missing')], []))).toEqual([[undefined, ['A']]]);
	});
});
