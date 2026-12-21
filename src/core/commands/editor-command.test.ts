import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi } from '../editor/editor-context.ts';
import type { GwHostContext } from '../extension-registry/manifest-types.ts';
import { State } from '../state/state.ts';
import { editorCommand } from './editor-command.ts';

afterEach(() => vi.restoreAllMocks());

const editors = new State<GwEditorApi | undefined>(undefined);
const ctx = {
	host: document.body,
	consume: (context: unknown) => {
		if (context === GW_EDITOR_CONTEXT) return { current: editors };
		throw new Error('Unexpected context.');
	},
} as unknown as GwHostContext;

describe('editorCommand', () => {
	it('is enabled while there is an editor, and runs with it and the context', async () => {
		const run = vi.fn();
		const command = editorCommand(run);
		editors.set(undefined);
		const enabled = command.isEnabled!(ctx);
		expect(enabled.get()).toBe(false);
		await command.execute(ctx);
		expect(run).not.toHaveBeenCalled();

		const editor = {} as GwEditorApi;
		editors.set(editor);
		expect(enabled.get()).toBe(true);
		await command.execute(ctx);
		expect(run).toHaveBeenCalledWith(editor, ctx);
		editors.set(undefined);
	});
});
