import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from './notification-manager.ts';

describe('GwNotificationManager', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('adds notifications, oldest first', () => {
		const manager = new GwNotificationManager();
		const [a, b] = [document.createElement('div'), document.createElement('div')];
		manager.open(a);
		manager.open(b);
		expect(manager.entries.get().map((entry) => entry.element)).toEqual([a, b]);
	});

	it('keeps a notification until it is closed, and ignores a second close', async () => {
		const manager = new GwNotificationManager();
		const handle = manager.open(document.createElement('div'));
		vi.advanceTimersByTime(60_000);
		expect(manager.entries.get()).toHaveLength(1);
		handle.close();
		handle.close();
		await handle.closed;
		expect(manager.entries.get()).toHaveLength(0);
	});

	it('shows a status, which closes itself after its duration', async () => {
		const manager = new GwNotificationManager();
		const handle = manager.showStatus({ message: 'Saved' }, 3000);
		expect(manager.statuses.get().map((entry) => entry.data.message)).toEqual(['Saved']);
		vi.advanceTimersByTime(2999);
		expect(manager.statuses.get()).toHaveLength(1);
		vi.advanceTimersByTime(1);
		await handle.closed;
		expect(manager.statuses.get()).toHaveLength(0);
		// The status is apart from the notifications.
		expect(manager.entries.get()).toHaveLength(0);
	});

	it('replaces the status with the next one, and cancels the timer of the first', async () => {
		const manager = new GwNotificationManager();
		const first = manager.showStatus({ message: 'One' }, 3000);
		const second = manager.showStatus({ message: 'Two' }, 5000);
		await first.closed;
		expect(manager.statuses.get().map((entry) => entry.data.message)).toEqual(['Two']);
		expect(vi.getTimerCount()).toBe(1);
		vi.advanceTimersByTime(3000);
		expect(manager.statuses.get()).toHaveLength(1);
		second.close();
		expect(manager.statuses.get()).toHaveLength(0);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('has a context token', () => {
		expect(GW_NOTIFICATION_MANAGER_CONTEXT).toBe('Gw.Context.NotificationManager');
	});
});
