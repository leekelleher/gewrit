import { userEvent } from 'vitest/browser';
import { html, LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GwPanelManifest } from '../extension-registry/manifest-types.ts';
import { GwAppElement } from '../app/app.element.ts';
import type { GwTextInputApi } from '../text-input/text-input-context.ts';
import { appHost, mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { togglePanel } from './toggle-panel.ts';
import type { GwPanelHandle } from './toggle-panel.ts';

/** A panel with a field, which takes the focus. */
class TestPanel extends LitElement {
	static override shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true };
	manifest?: GwPanelManifest;
	panel?: GwPanelHandle;
	protected override render() {
		return html`<input aria-label="In the panel" />`;
	}
}

let app: GwAppElement;
let text: HTMLTextAreaElement;

/** Register a panel with an element of its own. */
function register(alias: string, element: CustomElementConstructor = class extends TestPanel {}, label?: string) {
	const elementName = uniqueTag('gw-test-panel');
	customElements.define(elementName, element);
	app.registry.register({ type: 'panel', alias, name: alias, elementName, ...(label ? { meta: { label } } : {}) });
}

beforeEach(async () => {
	app = await mount(new GwAppElement());
	await app.startContexts();
	await app.updateComplete;
	register('Test.Panel.A', undefined, 'First panel');
	register('Test.Panel.B');
	// A text input, as an editor engine publishes it. It sits outside the panel.
	text = document.createElement('textarea');
	appHost(app).append(text);
	app.textInput.current.set({ focus: () => text.focus() } as unknown as GwTextInputApi);
	text.focus();
});

afterEach(unmountAll);

const host = () => app.shadowRoot!.querySelector('gw-panel-host')!;
const aside = () => host().shadowRoot!.querySelector('aside');
const panel = () => aside()?.querySelector('.content > *') as TestPanel | undefined;
const focused = () => {
	let element = document.activeElement;
	while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
	return element;
};

async function toggle(alias: string): Promise<void> {
	await togglePanel(appHost(app), alias);
	await host().updateComplete;
	await settle();
}

describe('togglePanel', () => {
	it('docks the panel with its title, gives it the focus, and closes it again', async () => {
		expect(aside()).toBeNull();
		await toggle('Test.Panel.A');
		expect(aside()!.getAttribute('aria-label')).toBe('First panel');
		expect(panel()!.manifest?.alias).toBe('Test.Panel.A');
		expect(aside()!.offsetWidth).toBeGreaterThan(0);
		expect(focused()).toBe(panel()!.shadowRoot!.querySelector('input'));

		await toggle('Test.Panel.A');
		expect(aside()).toBeNull();
		expect(focused()).toBe(text);
	});

	it('replaces the open panel with another one', async () => {
		await toggle('Test.Panel.A');
		const first = panel()!;
		await toggle('Test.Panel.B');
		expect(aside()!.getAttribute('aria-label')).toBe('Test.Panel.B');
		expect(panel()!.manifest?.alias).toBe('Test.Panel.B');
		// The panel that is gone cannot close the one that is there.
		first.panel!.close();
		await host().updateComplete;
		expect(panel()!.manifest?.alias).toBe('Test.Panel.B');
	});

	it('closes from the panel, from its close button and with Escape, and gives the focus back', async () => {
		for (const close of [
			() => panel()!.panel!.close(),
			() => aside()!.querySelector('button')!.click(),
			() => userEvent.keyboard('{Escape}'),
		]) {
			await toggle('Test.Panel.A');
			await close();
			await host().updateComplete;
			expect(aside()).toBeNull();
			expect(focused()).toBe(text);
		}
	});

	it('stays open when the panel used the Escape itself', async () => {
		await toggle('Test.Panel.A');
		panel()!.addEventListener('keydown', (event) => event.preventDefault());
		await userEvent.keyboard('{Escape}');
		await host().updateComplete;
		expect(panel()).toBeDefined();
	});

	it('leaves the focus where it is when it is not in the panel', async () => {
		await toggle('Test.Panel.A');
		const other = document.createElement('input');
		appHost(app).append(other);
		other.focus();
		panel()!.panel!.close();
		await host().updateComplete;
		expect(focused()).toBe(other);
	});

	it('focuses the close button of a panel that takes no focus', async () => {
		register('Test.Panel.Plain', class extends HTMLElement {});
		await toggle('Test.Panel.Plain');
		expect(focused()).toBe(aside()!.querySelector('button'));
	});

	it('stays open when the workspace changes', async () => {
		await toggle('Test.Panel.A');
		const element = panel();
		const elementName = uniqueTag('gw-test-workspace');
		customElements.define(elementName, class extends HTMLElement {});
		app.registry.register({ type: 'workspace', alias: 'Test.Workspace', name: 'Test', weight: 1000, elementName });
		await settle();
		expect(panel()).toBe(element);
	});

	it('keeps the focus when the palette opened it', async () => {
		app.registry.register({
			type: 'command',
			alias: 'Test.Command.Panel',
			name: 'Open the test panel',
			meta: { label: 'Open the test panel' },
			api: async () => ({ default: { execute: () => togglePanel(appHost(app), 'Test.Panel.A') } }),
		});
		const done = app.commands.execute('Gw.Command.Palette.Commands', appHost(app));
		await settle();
		await userEvent.keyboard('Open the test panel');
		await settle();
		await userEvent.keyboard('{Enter}');
		await done;
		await settle();
		expect(focused()).toBe(panel()!.shadowRoot!.querySelector('input'));
	});

	it('rejects for an alias that is not a panel', async () => {
		await expect(togglePanel(appHost(app), 'Missing')).rejects.toThrow('"Missing"');
		await expect(togglePanel(appHost(app), 'Gw.Modal.Confirm')).rejects.toThrow('"Gw.Modal.Confirm"');
	});
});
