import type { GwAnyManifest } from '@gewrit/core';

/** "Check accessibility": it looks for common problems in the Markdown of the focused text input. It only reads. */
export const name = 'Accessibility';

export const extensions: GwAnyManifest[] = [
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
