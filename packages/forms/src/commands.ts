import type { GwCommandApi, GwHostContext } from '@gewrit/core';
import { GW_FORMS_CONTEXT } from './forms.context.ts';

const show = (asText: boolean): GwCommandApi => ({
	execute: ({ consume }: GwHostContext) => consume(GW_FORMS_CONTEXT).asText.set(asText),
});

export const editAsText = show(true);
export const editAsForm = show(false);
