import { afterEach, describe, expect, it } from 'vitest';
import { mount, provider, settle, unmountAll } from '../test-utils.ts';
import { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from './modal-manager.ts';
import { GwModalHostElement } from './modal-host.element.ts';

async function mountHost() {
	const manager = new GwModalManager();
	const parent = await mount(provider([GW_MODAL_MANAGER_CONTEXT, manager]));
	const host = await mount(new GwModalHostElement(), parent);
	return { manager, host };
}

const dialogs = (host: GwModalHostElement) => [...host.shadowRoot!.querySelectorAll('dialog')];

describe('gw-modal-host', () => {
	afterEach(unmountAll);

	it('renders nothing without a manager, or without modals', async () => {
		const bare = await mount(new GwModalHostElement());
		expect(dialogs(bare)).toHaveLength(0);
		const { host } = await mountHost();
		expect(dialogs(host)).toHaveLength(0);
	});

	it('opens a modal dialog around the element', async () => {
		const { manager, host } = await mountHost();
		const content = document.createElement('button');
		manager.open(content);
		await host.updateComplete;
		const [dialog] = dialogs(host);
		expect(dialog!.open).toBe(true);
		expect(dialog!.matches(':modal')).toBe(true);
		expect(dialog!.className).toBe('dialog');
		expect(dialog!.contains(content)).toBe(true);
	});

	it('gives the dialog its label as the accessible name', async () => {
		const { manager, host } = await mountHost();
		manager.open(document.createElement('div'), { label: 'Save as' });
		manager.open(document.createElement('div'));
		await host.updateComplete;
		expect(dialogs(host)[0]!.getAttribute('aria-label')).toBe('Save as');
		expect(dialogs(host)[1]!.hasAttribute('aria-label')).toBe(false);
	});

	it('uses the top layout, near the top of the page', async () => {
		const { manager, host } = await mountHost();
		manager.open(document.createElement('div'), { layout: 'top' });
		await host.updateComplete;
		const [dialog] = dialogs(host);
		expect(dialog!.className).toBe('top');
		expect(dialog!.getBoundingClientRect().top).toBeLessThan(window.innerHeight * 0.2);
	});

	it('closes on a click outside the content when it is told to, and not on a click inside', async () => {
		const { manager, host } = await mountHost();
		const content = document.createElement('button');
		const handle = manager.open(content, { lightDismiss: true });
		await host.updateComplete;
		content.click();
		expect(manager.entries.get()).toHaveLength(1);
		dialogs(host)[0]!.click();
		await handle.closed;
		expect(manager.entries.get()).toHaveLength(0);
	});

	it('stays open on a click outside the content by default', async () => {
		const { manager, host } = await mountHost();
		manager.open(document.createElement('div'));
		await host.updateComplete;
		dialogs(host)[0]!.click();
		expect(manager.entries.get()).toHaveLength(1);
	});

	it('stacks modals, and Escape closes only the top one', async () => {
		const { manager, host } = await mountHost();
		const first = manager.open(document.createElement('div'), { layout: 'top' });
		const second = manager.open(document.createElement('div'));
		await host.updateComplete;
		expect(dialogs(host)).toHaveLength(2);
		dialogs(host)[1]!.dispatchEvent(new Event('cancel', { cancelable: true }));
		dialogs(host)[1]!.close();
		await second.closed;
		await host.updateComplete;
		expect(dialogs(host)).toHaveLength(1);
		expect(manager.entries.get()).toHaveLength(1);
		first.close();
	});

	it('removes the dialog when the modal is closed from code', async () => {
		const { manager, host } = await mountHost();
		const handle = manager.open(document.createElement('div'));
		await host.updateComplete;
		handle.close();
		await host.updateComplete;
		await settle();
		expect(dialogs(host)).toHaveLength(0);
	});
});
