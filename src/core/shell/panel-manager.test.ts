import { describe, expect, it } from 'vitest';
import { GW_PANEL_MANAGER_CONTEXT, GwPanelManager } from './panel-manager.ts';

describe('GwPanelManager', () => {
	it('has no panel at first', () => {
		expect(new GwPanelManager().current.get()).toBeUndefined();
	});

	it('opens a panel', () => {
		const manager = new GwPanelManager();
		const element = document.createElement('div');
		manager.open(element);
		expect(manager.current.get()?.element).toBe(element);
	});

	it('replaces the open panel, and closes the old one', async () => {
		const manager = new GwPanelManager();
		const first = manager.open(document.createElement('div'));
		const second = document.createElement('div');
		manager.open(second);
		expect(manager.current.get()?.element).toBe(second);
		expect(await first.closed).toBeUndefined();
	});

	it('closes the panel, and resolves `closed` with the value', async () => {
		const manager = new GwPanelManager();
		const handle = manager.open<number>(document.createElement('div'));
		handle.close(7);
		expect(await handle.closed).toBe(7);
		expect(manager.current.get()).toBeUndefined();
	});

	it('ignores a close from a panel that was already replaced', async () => {
		const manager = new GwPanelManager();
		const first = manager.open(document.createElement('div'));
		const second = document.createElement('div');
		manager.open(second);
		first.close();
		expect(manager.current.get()?.element).toBe(second);
	});

	it('has a context token', () => {
		expect(GW_PANEL_MANAGER_CONTEXT).toBe('Gw.Context.PanelManager');
	});
});
