import { afterEach, describe, expect, it } from 'vitest';
import { GwAppElement } from '../app/app.element.ts';
import { mount, provider, unmountAll } from '../test-utils.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from './notification-manager.ts';
import { GwStatusElement } from './status.element.ts';

describe('gw-status', () => {
	afterEach(unmountAll);

	const region = (element: GwStatusElement) => element.shadowRoot!.querySelector('[role="status"]')!;

	it('has a live region that is empty without a manager', async () => {
		const bare = await mount(new GwStatusElement());
		expect(region(bare).textContent).toBe('');
	});

	it('shows the message of the status with a dot in its colour, and nothing when it goes', async () => {
		const manager = new GwNotificationManager();
		const parent = await mount(provider([GW_NOTIFICATION_MANAGER_CONTEXT, manager]));
		const element = await mount(new GwStatusElement(), parent);
		const handle = manager.showStatus({ message: 'Saved', color: 'positive' }, 60_000);
		await element.updateComplete;
		expect(region(element).textContent).toBe('Saved');
		expect(region(element).querySelector('.dot')?.classList.contains('positive')).toBe(true);
		// A dot is for the eye only.
		expect(region(element).querySelector('.dot')?.getAttribute('aria-hidden')).toBe('true');
		handle.close();
		await element.updateComplete;
		expect(region(element).textContent).toBe('');
		expect(region(element).querySelector('.dot')).toBeNull();
	});

	it('uses the default colour, and translates a message that is a term key', async () => {
		// The English terms come with the app.
		const app = await mount(new GwAppElement());
		const element = await mount(new GwStatusElement(), app);
		app.notifications.showStatus({ message: '#gw_cancel' }, 60_000);
		await element.updateComplete;
		expect(region(element).querySelector('.dot')?.classList.contains('default')).toBe(true);
		await expect.poll(() => region(element).textContent).toBe('Cancel');
	});
});
