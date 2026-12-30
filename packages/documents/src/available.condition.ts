import { select } from '@gewrit/core';
import type { GwConditionFactory } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** True while something shows the document: an editor, or a view such as a form. */
const available: GwConditionFactory = ({ consume }) =>
	select(consume(GW_DOCUMENT_CONTEXT).view, (view) => view !== undefined);

export default available;
