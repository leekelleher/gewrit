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

	it('stays until it is closed, when it has no duration', async () => {
		const manager = new GwNotificationManager();
		const handle = manager.open(document.createElement('div'));
		vi.advanceTimersByTime(60_000);
		expect(manager.entries.get()).toHaveLength(1);
		handle.close();
		await handle.closed;
		expect(manager.entries.get()).toHaveLength(0);
	});

	it('closes itself after its duration', async () => {
		const manager = new GwNotificationManager();
		const handle = manager.open(document.createElement('div'), { duration: 3000 });
		vi.advanceTimersByTime(2999);
		expect(manager.entries.get()).toHaveLength(1);
		vi.advanceTimersByTime(1);
		await handle.closed;
		expect(manager.entries.get()).toHaveLength(0);
	});

	it('cancels the timer when it is closed early, and ignores a second close', () => {
		const manager = new GwNotificationManager();
		const handle = manager.open(document.createElement('div'), { duration: 3000 });
		manager.open(document.createElement('div'));
		handle.close();
		handle.close();
		vi.advanceTimersByTime(3000);
		expect(manager.entries.get()).toHaveLength(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('has a context token', () => {
		expect(GW_NOTIFICATION_MANAGER_CONTEXT).toBe('Gw.Context.NotificationManager');
	});
});
