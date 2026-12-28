import { select } from '../state/observable.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type { GwCommandApi, GwHostArgs } from '../extension-registry/manifest-types.ts';

/**
 * A command that works on the focused text input. It is enabled while there is one, and `run` gets it.
 * Without one it does nothing.
 */
export function textInputCommand(run: (input: GwTextInputApi, ctx: GwHostArgs) => void | Promise<void>): GwCommandApi {
	return {
		execute(ctx) {
			const input = ctx.consume(GW_TEXT_INPUT_CONTEXT).current.get();
			return input ? run(input, ctx) : undefined;
		},
		isEnabled({ consume }) {
			return select(consume(GW_TEXT_INPUT_CONTEXT).current, (input) => input !== undefined);
		},
	};
}
