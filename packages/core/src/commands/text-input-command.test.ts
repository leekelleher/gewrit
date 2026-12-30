import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import type { GwHostArgs } from '../extension-registry/manifest-types.ts';
import { State } from '../state/state.ts';
import { textInputCommand } from './text-input-command.ts';

afterEach(() => vi.restoreAllMocks());

const editors = new State<GwTextInputApi | undefined>(undefined);
const ctx = {
	host: document.body,
	consume: (context: unknown) => {
		if (context === GW_TEXT_INPUT_CONTEXT) return { current: editors };
		throw new Error('Unexpected context.');
	},
} as unknown as GwHostArgs;

describe('textInputCommand', () => {
	it('runs with the editor and the context, and does nothing without one', async () => {
		const run = vi.fn();
		const command = textInputCommand(run);
		editors.set(undefined);
		await command.execute(ctx);
		expect(run).not.toHaveBeenCalled();

		const editor = {} as GwTextInputApi;
		editors.set(editor);
		await command.execute(ctx);
		expect(run).toHaveBeenCalledWith(editor, ctx);
		editors.set(undefined);
	});
});
