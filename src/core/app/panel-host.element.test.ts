import { afterEach, describe, expect, it } from 'vitest';
import { mount, provider, unmountAll } from '../test-utils.ts';
import { GW_PANEL_MANAGER_CONTEXT, GwPanelManager } from './panel-manager.ts';
import { GwPanelHostElement } from './panel-host.element.ts';

describe('gw-panel-host', () => {
	afterEach(unmountAll);

	it('takes no space without a manager, or without a panel', async () => {
		const bare = await mount(new GwPanelHostElement());
		expect(bare.shadowRoot!.querySelector('aside')).toBeNull();
		const manager = new GwPanelManager();
		const parent = await mount(provider([GW_PANEL_MANAGER_CONTEXT, manager]));
		const host = await mount(new GwPanelHostElement(), parent);
		expect(host.shadowRoot!.querySelector('aside')).toBeNull();
	});

	it('docks the open panel, and removes it on close', async () => {
		const manager = new GwPanelManager();
		const parent = await mount(provider([GW_PANEL_MANAGER_CONTEXT, manager]));
		const host = await mount(new GwPanelHostElement(), parent);
		const content = document.createElement('p');
		const handle = manager.open(content);
		await host.updateComplete;
		const aside = host.shadowRoot!.querySelector('aside')!;
		expect(aside.getAttribute('aria-label')).toBe('Panel');
		expect(aside.contains(content)).toBe(true);
		expect(aside.offsetWidth).toBeGreaterThan(0);
		handle.close();
		await host.updateComplete;
		expect(host.shadowRoot!.querySelector('aside')).toBeNull();
	});
});
