// An extension package for the end-to-end tests. It fills every region of the shell:
// an editor, toolbar buttons, a dialog, a drawer, a panel and a toast. Plain JavaScript, like any external package.
import { GwModalToken, openModal, peek, togglePanel } from '@gewrit/core';

export const name = 'Fixture.Shell';

const DIALOG = new GwModalToken('Fixture.Modal.Dialog');
const DRAWER = new GwModalToken('Fixture.Modal.Drawer', { layout: 'drawer' });

const button = (label, onClick) => {
	const element = document.createElement('button');
	element.textContent = label;
	element.addEventListener('click', onClick);
	return element;
};

class FixtureEditor extends HTMLElement {
	connectedCallback() {
		this.style.cssText = 'display: flex; flex: 1; min-width: 0;';
		const textarea = document.createElement('textarea');
		textarea.setAttribute('aria-label', 'Fixture editor');
		textarea.style.cssText =
			'flex: 1; min-width: 0; font: inherit; color: inherit; background: transparent; border: 0;';
		this.replaceChildren(textarea);
	}
}

class FixtureModal extends HTMLElement {
	connectedCallback() {
		const heading = document.createElement('h2');
		heading.textContent = this.data.heading;
		this.replaceChildren(
			heading,
			button('Open another dialog', () => void openModal(this, DIALOG, { heading: 'Stacked on top' })),
			button('Close', () => this.modal.close()),
		);
	}
}

class FixturePanel extends HTMLElement {
	connectedCallback() {
		this.style.cssText = 'display: block; width: 16rem; padding: 1rem;';
		this.replaceChildren(
			'A panel',
			button('Close', () => this.panel.close()),
		);
	}
}

customElements.define('fixture-editor', FixtureEditor);
customElements.define('fixture-modal', FixtureModal);
customElements.define('fixture-panel', FixturePanel);

const command = (alias, execute) => ({
	type: 'command',
	alias,
	name: alias,
	api: async () => ({ default: { execute } }),
});

const toolbarItem = (label, weight) => ({
	type: 'toolbarItem',
	alias: `Fixture.ToolbarItem.${label}`,
	name: label,
	weight,
	meta: { command: `Fixture.Command.${label}`, label },
});

export const extensions = [
	{ type: 'editor', alias: 'Fixture.Editor', name: 'Fixture editor', elementName: 'fixture-editor' },
	{ type: 'modal', alias: DIALOG.alias, name: 'Dialog', elementName: 'fixture-modal' },
	{ type: 'modal', alias: DRAWER.alias, name: 'Drawer', elementName: 'fixture-modal' },
	{ type: 'panel', alias: 'Fixture.Panel', name: 'Panel', elementName: 'fixture-panel' },
	command('Fixture.Command.Dialog', ({ host }) => void openModal(host, DIALOG, { heading: 'A dialog' })),
	command('Fixture.Command.Drawer', ({ host }) => void openModal(host, DRAWER, { heading: 'A drawer' })),
	command('Fixture.Command.Panel', ({ host }) => togglePanel(host, 'Fixture.Panel')),
	command('Fixture.Command.Toast', ({ host }) => void peek(host, { message: 'A toast' })),
	toolbarItem('Dialog', 40),
	toolbarItem('Drawer', 30),
	toolbarItem('Panel', 20),
	toolbarItem('Toast', 10),
];
