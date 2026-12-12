import { css, html, LitElement } from 'lit';
import { GW_COMMANDS_CONTEXT, GwCommandsManager } from '../commands/commands.ts';
import { GwKeybindingsController } from '../commands/keybindings.controller.ts';
import type { GewritConfig } from '../config/config.ts';
import { ContextProvider } from '../context/context.ts';
import { GW_DOCUMENT_CONTEXT, GwDocumentManager } from '../document/document-manager.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { GW_EDITOR_CONTEXT } from '../editor/editor-context.ts';
import type { GwEditorApi, GwEditorContext } from '../editor/editor-context.ts';
import '../extension-slot/extension-slot.element.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GW_CONFIRM_MODAL } from '../modal/confirm.ts';
import { State } from '../state/state.ts';
import './modal-host.element.ts';
import './notification-host.element.ts';
import './panel-host.element.ts';
import { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from './modal-manager.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from './notification-manager.ts';
import { GW_PANEL_MANAGER_CONTEXT, GwPanelManager } from './panel-manager.ts';

/**
 * The app shell. It owns the registry, the commands and the overlay managers, and provides them as contexts.
 * Its regions are extension slots: a toolbar, an editor, and the panel, modal and notification hosts.
 */
export class GwAppElement extends LitElement {
	static override properties = {
		config: { attribute: false },
	};

	declare config?: GewritConfig;

	readonly registry = new GwExtensionRegistry();
	readonly modals = new GwModalManager();
	readonly panels = new GwPanelManager();
	readonly notifications = new GwNotificationManager();
	readonly commands = new GwCommandsManager(this.registry);
	readonly editor: GwEditorContext = { current: new State<GwEditorApi | undefined>(undefined) };
	readonly #localize = new GwLocalizeController(this, this.registry);
	readonly documents = new GwDocumentManager(this.registry, this.editor, (key) => this.#localize.term(key));

	static override styles = css`
		:host {
			/* Solarized. The tokens below are the shell's theme: extensions use them, and may override them. */
			--gw-bg: light-dark(#fdf6e3, #002b36);
			--gw-fg: light-dark(#657b83, #839496);
			--gw-surface: light-dark(#eee8d5, #073642);
			--gw-border: light-dark(#93a1a1, #586e75);

			display: flex;
			flex-direction: column;
			height: 100vh;
			/* Follows the system. A theme extension sets --gw-color-scheme (light or dark) on the page to choose. */
			color-scheme: var(--gw-color-scheme, light dark);
			color: var(--gw-fg);
			background: var(--gw-bg);
			font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		}

		header {
			display: flex;
			justify-content: flex-end;
			align-items: center;
			gap: 0.75rem;
			padding: 0 1rem;
			height: var(--gw-toolbar-height, 2.5rem);
			box-sizing: border-box;
		}

		nav {
			display: flex;
			align-items: center;
			gap: 0.5rem;
		}

		.body {
			flex: 1;
			display: flex;
			min-height: 0;
		}

		main {
			flex: 1;
			min-width: 0;
			display: flex;
		}
	`;

	// The contexts are provided to every descendant, including elements created by slots and hosts.
	protected readonly providers = [
		new ContextProvider(this, { context: GW_EXTENSION_REGISTRY_CONTEXT, initialValue: this.registry }),
		new ContextProvider(this, { context: GW_MODAL_MANAGER_CONTEXT, initialValue: this.modals }),
		new ContextProvider(this, { context: GW_PANEL_MANAGER_CONTEXT, initialValue: this.panels }),
		new ContextProvider(this, { context: GW_NOTIFICATION_MANAGER_CONTEXT, initialValue: this.notifications }),
		new ContextProvider(this, { context: GW_COMMANDS_CONTEXT, initialValue: this.commands }),
		new ContextProvider(this, { context: GW_EDITOR_CONTEXT, initialValue: this.editor }),
		new ContextProvider(this, { context: GW_DOCUMENT_CONTEXT, initialValue: this.documents }),
	];

	// Key presses inside the app run `keybinding` extensions.
	protected readonly keybindings = new GwKeybindingsController(this, this.registry, this.commands, this.editor);

	constructor() {
		super();
		this.registry.registerMany([
			// The core's own English terms. Packages override them with a localization of a higher weight.
			{
				type: 'localization',
				alias: 'Gw.Localization.Core.En',
				name: 'Core (English)',
				weight: -100,
				meta: { culture: 'en' },
				localizations: () => import('../localization/core.en.ts'),
			},
			// The question that `confirm()` asks.
			{
				type: 'modal',
				alias: GW_CONFIRM_MODAL.alias,
				name: 'Confirm',
				elementName: 'gw-confirm-modal',
				element: () => import('../modal/confirm-modal.element.ts'),
			},
		]);
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.documents.start();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.documents.stop();
	}

	override render() {
		return html`
			<header>
				<nav id="toolbar" aria-label="Toolbar"><gw-extension-slot type="toolbarItem"></gw-extension-slot></nav>
			</header>
			<div class="body">
				<main><gw-extension-slot type="editor" single></gw-extension-slot></main>
				<gw-panel-host></gw-panel-host>
			</div>
			<gw-modal-host></gw-modal-host>
			<gw-notification-host></gw-notification-host>
		`;
	}
}

customElements.define('gw-app', GwAppElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-app': GwAppElement;
	}
}
