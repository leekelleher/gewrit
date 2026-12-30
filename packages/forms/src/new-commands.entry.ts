import type { GwEntryPointApi } from '@gewrit/core';
import type { GwContentTypeManifest } from './types.ts';

const aliasOf = (type: GwContentTypeManifest): string => `Gw.Command.Forms.New.${type.alias}`;

/** A command "New …" for each content type, also for those that register later. */
const entry: GwEntryPointApi = {
	onInit({ registry }) {
		let known: readonly GwContentTypeManifest[] = [];
		return registry.byType('contentType').subscribe((types) => {
			for (const type of known) {
				if (!types.includes(type)) registry.unregister(aliasOf(type));
			}
			for (const type of types) {
				if (known.includes(type)) continue;
				registry.register({
					type: 'command',
					alias: aliasOf(type),
					name: `New ${type.meta.label}`,
					group: 'Gw.Group.Documents',
					conditions: [{ alias: 'Gw.Condition.Document.Available' }],
					meta: { label: `New ${type.meta.label}`, icon: type.meta.icon },
					api: async () => ({ default: (await import('./new-document.ts')).newDocumentOf(type) }),
				});
			}
			known = types;
		});
	},
};

export default entry;
