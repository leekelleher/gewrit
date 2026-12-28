import { select } from '@gewrit/core';
import type { GwConditionFactory } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** True while the document in the editor is a saved one: it has an id. A new document that was not saved has none. */
const saved: GwConditionFactory = ({ consume }) =>
	select(consume(GW_DOCUMENT_CONTEXT).state, ({ id }) => id !== undefined);

export default saved;
