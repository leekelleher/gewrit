import type { GwAnyManifest } from '@gewrit/core';
import type { GwAccessibilityCheck, GwAccessibilityCheckManifest } from './types.ts';

const builtIn = (
	alias: string,
	title: string,
	exportName: 'altText' | 'headings' | 'links',
): GwAccessibilityCheckManifest => ({
	type: 'accessibilityCheck',
	alias: `Gw.AccessibilityCheck.${alias}`,
	name: title,
	api: async () => ({ default: (await import('./checks.ts'))[exportName] satisfies GwAccessibilityCheck }),
});

/**
 * "Check accessibility": it looks for problems in the Markdown of the focused text input. It only reads. Each check is an
 * `accessibilityCheck` extension, so that other packages can add their own.
 */
export const name = 'Accessibility';

export const extensions: GwAnyManifest[] = [
	builtIn('AltText', 'Images have alt text', 'altText'),
	builtIn('Headings', 'Headings do not skip a level', 'headings'),
	builtIn('Links', 'Links say where they go', 'links'),
	{
		type: 'panel',
		alias: 'Gw.Panel.Accessibility',
		name: 'Accessibility check',
		meta: { label: '#accessibility_title' },
		elementName: 'gw-accessibility-panel',
		element: () => import('./accessibility-panel.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Accessibility.Check',
		name: 'Check accessibility',
		conditions: [{ alias: 'Gw.Condition.TextInputAvailable' }],
		meta: { label: '#accessibility_check', icon: 'accessibility' },
		api: () => import('./check-command.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Accessibility',
		name: 'Accessibility icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Accessibility.En',
		name: 'Accessibility (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
