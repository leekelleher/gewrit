import { select } from '../state/observable.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwConditionFactory } from '../extension-registry/manifest-types.ts';

/**
 * True while there is a text input to work on. Use it for commands: unlike `Gw.Condition.TextInputFocused`, it stays
 * true while the focus is in the command palette or on a toolbar button.
 */
const textInputAvailable: GwConditionFactory = ({ consume }) =>
	select(consume(GW_TEXT_INPUT_CONTEXT).current, (input) => input !== undefined);

export default textInputAvailable;
