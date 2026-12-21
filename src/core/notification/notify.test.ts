import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwAppElement } from '../app/app.element.ts';
import { mount, unmountAll } from '../test-utils.ts';
import { GwNotificationElement } from './notification.element.ts';
import { PEEK_DURATION, peek, stay } from './notify.ts';

let app: GwAppElement;
let host: HTMLElement;

beforeEach(async () => {
	app = await mount(new GwAppElement());
	host = document.createElement('button');
	app.shadowRoot!.querySelector('main')!.append(host);
});

afterEach(() => {
	vi.useRealTimers();
	unmountAll();
});

const entries = () => app.notifications.entries.get();
const shown = () => entries()[0]!.element as GwNotificationElement;

describe('peek and stay', () => {
	it('shows the message, the headline and the colour', async () => {
		stay(host, { message: 'Saved', headline: 'Done', color: 'positive' });
		const element = shown();
		await element.updateComplete;
		expect(element.shadowRoot!.querySelector('strong')?.textContent).toBe('Done');
		expect(element.shadowRoot!.querySelector('.text')?.textContent).toContain('Saved');
		expect(element.getAttribute('color')).toBe('positive');
	});

	it('uses the default colour, and no headline, when none is given', async () => {
		stay(host, { message: 'Hello' });
		const element = shown();
		await element.updateComplete;
		expect(element.color).toBe('default');
		expect(element.shadowRoot!.querySelector('strong')).toBeNull();
	});

	it('translates a message and a headline that are term keys', async () => {
		stay(host, { message: '#gw_cancel', headline: '#gw_confirm' });
		const element = shown();
		await element.updateComplete;
		await vi.waitFor(() => {
			expect(element.shadowRoot!.querySelector('strong')?.textContent).toBe('Confirm');
			expect(element.shadowRoot!.querySelector('.text')?.textContent).toContain('Cancel');
		});
	});

	it('shows a peek in the status, not as a notification, and closes it by itself after a few seconds', () => {
		vi.useFakeTimers();
		peek(host, { message: 'Hi', color: 'positive' });
		expect(entries()).toHaveLength(0);
		expect(app.notifications.statuses.get().map((entry) => entry.data)).toEqual([{ message: 'Hi', color: 'positive' }]);
		vi.advanceTimersByTime(PEEK_DURATION - 1);
		expect(app.notifications.statuses.get()).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(app.notifications.statuses.get()).toHaveLength(0);
	});

	it('replaces a peek with the next one, and the handle closes it sooner', async () => {
		const first = peek(host, { message: 'One' });
		const second = peek(host, { message: 'Two' });
		await first.closed;
		expect(app.notifications.statuses.get().map((entry) => entry.data.message)).toEqual(['Two']);
		second.close();
		expect(app.notifications.statuses.get()).toHaveLength(0);
	});

	it('keeps a stay until it is closed with the handle', async () => {
		vi.useFakeTimers();
		const handle = stay(host, { message: 'Hi' });
		vi.advanceTimersByTime(60_000);
		expect(entries()).toHaveLength(1);
		handle.close();
		await handle.closed;
		expect(entries()).toHaveLength(0);
	});

	it('closes when the user presses the close button, which is labelled in English', async () => {
		stay(host, { message: 'Hi' });
		const element = shown();
		await element.updateComplete;
		const button = element.shadowRoot!.querySelector('button')!;
		// The English terms load a moment after the app starts.
		await vi.waitFor(() => expect(button.getAttribute('aria-label')).toBe('Close'));
		button.click();
		expect(entries()).toHaveLength(0);
	});

	it('throws when the host is outside the app', () => {
		expect(() => peek(document.createElement('div'), { message: 'Hi' })).toThrow('Nothing provides');
	});
});
