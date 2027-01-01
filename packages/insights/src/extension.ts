import type { GwAnyManifest } from '@gewrit/core';

/** A dialog that lists the registered extensions, by package. It only reads. */
export const name = 'Insights';

export const extensions: GwAnyManifest[] = [
	{
		type: 'modal',
		alias: 'Gw.Modal.Insights',
		name: 'Enabled extensions',
		elementName: 'gw-insights-modal',
		element: () => import('./insights-modal.element.ts'),
	},
	{
		type: 'command',
		alias: 'Gw.Command.Insights.Show',
		name: 'Enabled extensions',
		meta: { label: '#insights_title', icon: 'puzzle' },
		api: () => import('./show-command.ts'),
	},
	{
		type: 'icons',
		alias: 'Gw.Icons.Insights',
		name: 'Insights icons',
		icons: () => import('./icons.ts'),
	},
	{
		type: 'localization',
		alias: 'Gw.Localization.Insights.En',
		name: 'Insights (English)',
		meta: { culture: 'en' },
		localizations: () => import('./localization/en.ts'),
	},
];
