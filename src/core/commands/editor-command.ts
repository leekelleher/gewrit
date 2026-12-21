import { select } from '../state/observable.ts';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi } from '../editor/editor-context.ts';
import type { GwCommandApi, GwHostContext } from '../extension-registry/manifest-types.ts';

/**
 * A command that works on the active editor. It is enabled while there is an editor, and `run` gets it.
 * Without an editor it does nothing.
 */
export function editorCommand(run: (editor: GwEditorApi, ctx: GwHostContext) => void | Promise<void>): GwCommandApi {
	return {
		execute(ctx) {
			const editor = ctx.consume(GW_EDITOR_CONTEXT).current.get();
			return editor ? run(editor, ctx) : undefined;
		},
		isEnabled({ consume }) {
			return select(consume(GW_EDITOR_CONTEXT).current, (editor) => editor !== undefined);
		},
	};
}
