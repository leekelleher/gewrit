import { GW_DOCUMENT_CONTEXT } from '@gewrit/core';
import type { GwEntryPointApi } from '@gewrit/core';
import { remember } from './recent.ts';

/** Remembers the documents that are opened or saved, for the command palette. A new document is not one yet. */
const entry: GwEntryPointApi = {
	onInit({ consume }) {
		return consume(GW_DOCUMENT_CONTEXT).state.subscribe(({ collection, id }) => {
			if (collection !== undefined && id !== undefined) remember({ collection, id });
		});
	},
};

export default entry;
