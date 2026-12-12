import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GwAppElement } from '../shell/app.element.ts';
import { mount, settle, unmountAll } from '../test-utils.ts';
import { confirm, GW_CONFIRM_MODAL } from './confirm.ts';
import type { GwConfirmModalElement } from './confirm-modal.element.ts';

let app: GwAppElement;
let host: HTMLElement;

beforeEach(async () => {
	app = await mount(new GwAppElement());
	host = document.createElement('button');
	app.shadowRoot!.querySelector('main')!.append(host);
});

afterEach(unmountAll);

/** The confirm modal that is open now. */
async function openElement(): Promise<GwConfirmModalElement> {
	// The element of the modal loads lazily.
	await vi.waitFor(() => expect(app.modals.entries.get()).toHaveLength(1));
	const element = app.modals.entries.get()[0]!.element as GwConfirmModalElement;
	await element.updateComplete;
	return element;
}

const button = (element: GwConfirmModalElement, name: 'confirm' | 'cancel') =>
	element.shadowRoot!.querySelector<HTMLButtonElement>(`button.${name}`)!;

describe('confirm', () => {
	it('uses a modal of the core', () => {
		expect(app.registry.get(GW_CONFIRM_MODAL.alias)?.type).toBe('modal');
	});

	it('resolves to true when the user confirms', async () => {
		const result = confirm(host, { message: 'Discard the changes?' });
		button(await openElement(), 'confirm').click();
		expect(await result).toBe(true);
		expect(app.modals.entries.get()).toHaveLength(0);
	});

	it('resolves to false when the user cancels', async () => {
		const result = confirm(host, { message: 'Discard the changes?' });
		button(await openElement(), 'cancel').click();
		expect(await result).toBe(false);
	});

	it('resolves to false when the user dismisses it', async () => {
		const result = confirm(host, { message: 'Discard the changes?' });
		await openElement();
		app.modals.entries.get()[0]!.close();
		expect(await result).toBe(false);
	});

	it('rejects when the host is outside the app', async () => {
		await expect(confirm(document.createElement('div'), { message: '?' })).rejects.toThrow('Nothing provides');
	});
});

describe('gw-confirm-modal', () => {
	it('shows the message, and the headline when there is one', async () => {
		void confirm(host, { headline: 'Unsaved changes', message: 'Discard the changes?' });
		const element = await openElement();
		expect(element.shadowRoot!.querySelector('strong')?.textContent).toBe('Unsaved changes');
		expect(element.shadowRoot!.textContent).toContain('Discard the changes?');
	});

	it('translates a headline and a message that are term keys', async () => {
		void confirm(host, { headline: '#gw_confirm', message: '#gw_cancel' });
		const element = await openElement();
		await vi.waitFor(() => {
			expect(element.shadowRoot!.querySelector('strong')?.textContent).toBe('Confirm');
			expect(element.shadowRoot!.querySelector('p')?.textContent).toBe('Cancel');
		});
	});

	it('has no headline by default', async () => {
		void confirm(host, { message: 'Sure?' });
		expect((await openElement()).shadowRoot!.querySelector('strong')).toBeNull();
	});

	it('names the buttons with the core terms', async () => {
		void confirm(host, { message: 'Sure?' });
		const element = await openElement();
		await new Promise((resolve) => setTimeout(resolve, 50));
		await element.updateComplete;
		expect(button(element, 'confirm').textContent?.trim()).toBe('Confirm');
		expect(button(element, 'cancel').textContent?.trim()).toBe('Cancel');
	});

	it('names the confirm button with a label, or a #term', async () => {
		void confirm(host, { message: 'Sure?', confirmLabel: 'Discard' });
		expect(button(await openElement(), 'confirm').textContent?.trim()).toBe('Discard');
		app.modals.entries.get()[0]!.close();

		void confirm(host, { message: 'Sure?', confirmLabel: '#gw_close' });
		const element = await openElement();
		await new Promise((resolve) => setTimeout(resolve, 50));
		await element.updateComplete;
		expect(button(element, 'confirm').textContent?.trim()).toBe('Close');
	});

	it('marks the colour of the confirm button', async () => {
		void confirm(host, { message: 'Sure?', color: 'danger' });
		expect((await openElement()).getAttribute('color')).toBe('danger');
	});

	it('works without data or a modal context', async () => {
		const element = await mount(document.createElement('gw-confirm-modal'));
		button(element, 'cancel').click();
		button(element, 'confirm').click();
		expect(element.shadowRoot!.querySelector('p')?.textContent).toBe('');
	});

	it('puts the focus on Cancel, so that Enter does not destroy anything', async () => {
		void confirm(host, { message: 'Sure?' });
		const element = await openElement();
		await settle();
		expect(element.shadowRoot!.activeElement).toBe(button(element, 'cancel'));
	});
});
