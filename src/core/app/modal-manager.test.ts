import { describe, expect, it } from 'vitest';
import { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from './modal-manager.ts';

describe('GwModalManager', () => {
	it('opens a modal with the dialog layout by default', () => {
		const manager = new GwModalManager();
		const element = document.createElement('div');
		manager.open(element);
		expect(manager.entries.get()).toMatchObject([{ element, layout: 'dialog' }]);
	});

	it('does not close on a click outside unless it is told to', () => {
		const manager = new GwModalManager();
		manager.open(document.createElement('div'));
		manager.open(document.createElement('div'), { layout: 'top', lightDismiss: true });
		expect(manager.entries.get().map((entry) => [entry.layout, entry.lightDismiss])).toEqual([
			['dialog', false],
			['top', true],
		]);
	});

	it('stacks modals, last opened on top', () => {
		const manager = new GwModalManager();
		const [a, b] = [document.createElement('div'), document.createElement('div')];
		manager.open(a, { layout: 'drawer' });
		manager.open(b);
		expect(manager.entries.get().map((entry) => entry.element)).toEqual([a, b]);
		expect(manager.entries.get().map((entry) => entry.layout)).toEqual(['drawer', 'dialog']);
	});

	it('closes one modal, and resolves `closed` with the value', async () => {
		const manager = new GwModalManager();
		const first = manager.open<string>(document.createElement('div'));
		manager.open(document.createElement('div'));
		first.close('result');
		expect(await first.closed).toBe('result');
		expect(manager.entries.get()).toHaveLength(1);
	});

	it('ignores a second close', async () => {
		const manager = new GwModalManager();
		const handle = manager.open<string>(document.createElement('div'));
		handle.close('first');
		handle.close('second');
		expect(await handle.closed).toBe('first');
	});

	it('has a context token', () => {
		expect(GW_MODAL_MANAGER_CONTEXT).toBe('Gw.Context.ModalManager');
	});
});
