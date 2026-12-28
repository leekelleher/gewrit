import type { GwConditionFactory } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';

/** True while the text in the editor has changes that are not saved. */
const dirty: GwConditionFactory = ({ consume }) => consume(GW_DOCUMENT_CONTEXT).dirty;

export default dirty;
