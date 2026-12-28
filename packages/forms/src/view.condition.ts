import { GW_EXTENSION_REGISTRY_CONTEXT, State } from '@gewrit/core';
import type { GwConditionFactory } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import { GW_FORMS_CONTEXT } from './forms.context.ts';
import { contentTypeOf } from './values.ts';

/**
 * True while the open document has a content type and shows as `config.view`: `'form'` or `'text'`.
 */
const view: GwConditionFactory = ({ consume, config }) => {
	const documents = consume(GW_DOCUMENT_CONTEXT);
	const { asText } = consume(GW_FORMS_CONTEXT);
	const types = consume(GW_EXTENSION_REGISTRY_CONTEXT).byType('contentType');
	const compute = (): boolean =>
		contentTypeOf(types.get(), documents.state.get().collection) !== undefined &&
		asText.get() === (config.view === 'text');
	return {
		get: compute,
		subscribe(observer, options) {
			const state = new State(compute());
			const update = (): void => state.set(compute());
			const stops = [
				documents.state.subscribe(update, { immediate: false }),
				asText.subscribe(update, { immediate: false }),
				types.subscribe(update, { immediate: false }),
			];
			const stop = state.subscribe(observer, options);
			return () => {
				stop();
				for (const stopSource of stops) stopSource();
			};
		},
	};
};

export default view;
