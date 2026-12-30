import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type { GwCommandApi, GwHostArgs } from '../extension-registry/manifest-types.ts';

/**
 * A command that works on the focused text input. `run` gets it, and without one it does nothing.
 * Give its manifest the condition `Gw.Condition.TextInputAvailable`, so that it is only listed while there is one.
 */
export function textInputCommand(run: (input: GwTextInputApi, ctx: GwHostArgs) => void | Promise<void>): GwCommandApi {
	return {
		execute(ctx) {
			const input = ctx.consume(GW_TEXT_INPUT_CONTEXT).current.get();
			return input ? run(input, ctx) : undefined;
		},
	};
}
