import { afterEach, describe, expect, it } from 'vitest';
import { mount, provider, unmountAll } from '../test-utils.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from './notification-manager.ts';
import { GwNotificationHostElement } from './notification-host.element.ts';

describe('gw-notification-host', () => {
	afterEach(unmountAll);

	it('has a polite live region, which is empty without a manager', async () => {
		const bare = await mount(new GwNotificationHostElement());
		const region = bare.shadowRoot!.querySelector('[aria-live]')!;
		expect(region.getAttribute('aria-live')).toBe('polite');
		expect(region.querySelectorAll('.item')).toHaveLength(0);
	});

	it('shows notifications in the live region, and removes them on close', async () => {
		const manager = new GwNotificationManager();
		const parent = await mount(provider([GW_NOTIFICATION_MANAGER_CONTEXT, manager]));
		const host = await mount(new GwNotificationHostElement(), parent);
		const content = document.createElement('span');
		const handle = manager.open(content);
		await host.updateComplete;
		const items = host.shadowRoot!.querySelectorAll('[aria-live] .item');
		expect(items).toHaveLength(1);
		expect(items[0]!.contains(content)).toBe(true);
		handle.close();
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(0);
	});
});
