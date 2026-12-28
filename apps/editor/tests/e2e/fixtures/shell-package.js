// An extension package for the end-to-end tests. It fills every region of the shell:
// a workspace, an editor engine, toolbar buttons, a dialog and a toast. Plain JavaScript, like any external package.
import { GwModalToken, openModal, peek } from '@gewrit/core';

export const name = 'Fixture.Shell';

const DIALOG = new GwModalToken('Fixture.Modal.Dialog');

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

class FixtureWorkspace extends HTMLElement {
	connectedCallback() {
		this.style.cssText = 'display: flex; flex: 1; min-width: 0;';
		this.innerHTML =
			'<gw-workspace-layout><gw-extension-slot type="editorEngine" single></gw-extension-slot></gw-workspace-layout>';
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

customElements.define('fixture-workspace', FixtureWorkspace);
customElements.define('fixture-editor', FixtureEditor);
customElements.define('fixture-modal', FixtureModal);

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
	{ type: 'workspace', alias: 'Fixture.Workspace', name: 'Fixture', elementName: 'fixture-workspace' },
	{ type: 'editorEngine', alias: 'Fixture.Editor', name: 'Fixture editor', elementName: 'fixture-editor' },
	{ type: 'modal', alias: DIALOG.alias, name: 'Dialog', elementName: 'fixture-modal' },
	command('Fixture.Command.Dialog', ({ host }) => void openModal(host, DIALOG, { heading: 'A dialog' })),
	command('Fixture.Command.Toast', ({ host }) => void peek(host, { message: 'A toast' })),
	toolbarItem('Dialog', 40),
	toolbarItem('Toast', 10),
];
