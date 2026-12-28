import { createGwContext, State } from '@gewrit/core';
import type { GwContextFactory } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

export interface GwForms {
	/** Did the user choose to see the form as text? It ends when another text is put in place. */
	readonly asText: State<boolean>;
}

export const GW_FORMS_CONTEXT = createGwContext<GwForms>('Gw.Context.Forms');

const create: GwContextFactory = ({ consume }) => {
	const asText = new State(false);
	const stop = consume(GW_DOCUMENT_CONTEXT).loaded.subscribe(() => asText.set(false), { immediate: false });
	return { context: GW_FORMS_CONTEXT, value: { asText }, stop };
};

export default create;
