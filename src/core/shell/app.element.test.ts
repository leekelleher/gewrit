import { afterEach, describe, expect, it, vi } from 'vitest';
import { GW_COMMANDS_CONTEXT } from '../commands/commands.ts';
import { consumeOnce } from '../context/consume-once.ts';
import { GW_DOCUMENT_CONTEXT } from '../document/document-manager.ts';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi } from '../editor/editor-context.ts';
import type { GwElementManifest } from '../extension-registry/manifest.ts';
import type { GwLocalizationManifest } from '../extension-registry/manifest-types.ts';
import { State } from '../state/state.ts';
import { mount, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwAppElement } from './app.element.ts';

function item(alias: string, type: string, weight = 0): GwElementManifest {
	const elementName = uniqueTag('gw-item');
	customElements.define(elementName, class extends HTMLElement {});
	return { type, alias, name: alias, elementName, weight };
}

describe('gw-app', () => {
	afterEach(unmountAll);

	it('renders a toolbar with a labelled nav', async () => {
		const app = await mount(new GwAppElement());
		expect(app.shadowRoot!.querySelector('header nav#toolbar')?.getAttribute('aria-label')).toBe('Toolbar');
	});

	it('fills the toolbar and the editor from registered manifests', async () => {
		const app = await mount(new GwAppElement());
		app.registry.registerMany([
			item('Toolbar.Low', 'toolbarItem'),
			item('Toolbar.High', 'toolbarItem', 10),
			item('Editor.One', 'editor', 1),
			item('Editor.Two', 'editor'),
		]);
		await settle();
		const slotItems = (selector: string) =>
			[...app.shadowRoot!.querySelector(selector)!.shadowRoot!.children].map(
				(el) => (el as HTMLElement & { manifest: GwElementManifest }).manifest.alias,
			);
		expect(slotItems('nav gw-extension-slot')).toEqual(['Toolbar.High', 'Toolbar.Low']);
		expect(slotItems('main gw-extension-slot')).toEqual(['Editor.One']);
	});

	it('provides the commands and the editor holder to its descendants', async () => {
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		app.shadowRoot!.querySelector('main')!.append(child);
		expect(consumeOnce(child, GW_COMMANDS_CONTEXT)).toBe(app.commands);
		expect(consumeOnce(child, GW_EDITOR_CONTEXT)).toBe(app.editor);
		expect(app.editor.current.get()).toBeUndefined();
	});

	it('provides the document manager, and keeps the page title only while it is connected', async () => {
		const title = document.title;
		const app = await mount(new GwAppElement());
		const child = document.createElement('div');
		app.shadowRoot!.querySelector('main')!.append(child);
		expect(consumeOnce(child, GW_DOCUMENT_CONTEXT)).toBe(app.documents);

		app.editor.current.set({ text: new State('changed'), getText: () => 'changed' } as unknown as GwEditorApi);
		expect(document.title).toContain('● ');
		app.remove();
		expect(document.title).toBe(title);
	});

	it('names an unsaved new document with the core term', async () => {
		const app = await mount(new GwAppElement());
		const editor = { text: new State('changed'), getText: () => 'changed' } as unknown as GwEditorApi;
		// The core terms load lazily.
		await vi.waitFor(() => {
			app.editor.current.set(undefined);
			app.editor.current.set(editor);
			expect(document.title).toContain('● New document');
		});
		app.remove();
	});

	it('follows the --gw-color-scheme token, and the system without it', async () => {
		const app = await mount(new GwAppElement());
		expect(getComputedStyle(app).colorScheme).toBe('light dark');
		document.documentElement.style.setProperty('--gw-color-scheme', 'dark');
		expect(getComputedStyle(app).colorScheme).toBe('dark');
		document.documentElement.style.removeProperty('--gw-color-scheme');
	});

	it('runs the command of a keybinding when its keys are pressed inside the app', async () => {
		const app = await mount(new GwAppElement());
		const execute = vi.fn();
		app.registry.registerMany([
			{ type: 'command', alias: 'Cmd', name: 'Cmd', api: async () => ({ default: { execute } }) },
			{ type: 'keybinding', alias: 'Kb', name: 'Kb', meta: { key: 'F2', command: 'Cmd' } },
		]);
		const main = app.shadowRoot!.querySelector('main')!;
		main.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, composed: true }));
		await settle();
		expect(execute).toHaveBeenCalledOnce();
	});

	it('registers its own English terms', async () => {
		const app = await mount(new GwAppElement());
		const terms = (await app.registry.get<GwLocalizationManifest>('Gw.Localization.Core.En')!.localizations()).default;
		expect(terms.gw_close).toBe('Close');
	});

	it('opens modals in the modal host', async () => {
		const app = await mount(new GwAppElement());
		app.modals.open(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-modal-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('dialog[open]')).toHaveLength(1);
	});

	it('docks a panel and shrinks the editor beside it', async () => {
		const app = await mount(new GwAppElement());
		const main = app.shadowRoot!.querySelector('main')!;
		const before = main.offsetWidth;
		app.panels.open(document.createElement('div'));
		await app.shadowRoot!.querySelector('gw-panel-host')!.updateComplete;
		expect(main.offsetWidth).toBeLessThan(before);
	});

	it('shows notifications in the notification host', async () => {
		const app = await mount(new GwAppElement());
		app.notifications.add(document.createElement('div'));
		const host = app.shadowRoot!.querySelector('gw-notification-host')!;
		await host.updateComplete;
		expect(host.shadowRoot!.querySelectorAll('.item')).toHaveLength(1);
	});
});
