import { css, html, LitElement } from 'lit';
import {
	ContextConsumer,
	GW_MODAL_MANAGER_CONTEXT,
	GW_NOTIFICATION_MANAGER_CONTEXT,
	GW_PANEL_MANAGER_CONTEXT,
} from '@gewrit/core';
import type { GwElementManifest, GwModalLayout } from '@gewrit/core';
import type { GwSandboxContentElement } from './sandbox-content.element.ts';
import './sandbox-content.element.ts';

type Action = 'dialog' | 'drawer' | 'panel' | 'toast';

/** A toolbar button. The manifest's `meta.label` and `meta.action` say what it shows and does. */
export class GwSandboxButtonElement extends LitElement {
	static override properties = { manifest: { attribute: false } };

	declare manifest?: GwElementManifest;

	static override styles = css`
		button {
			color: inherit;
			background: transparent;
			border: 1px solid var(--gw-border, currentColor);
			border-radius: 0.25rem;
			padding: 0.25rem 0.5rem;
			font: inherit;
			cursor: pointer;
		}
	`;

	readonly #modals = new ContextConsumer(this, { context: GW_MODAL_MANAGER_CONTEXT });
	readonly #panels = new ContextConsumer(this, { context: GW_PANEL_MANAGER_CONTEXT });
	readonly #notifications = new ContextConsumer(this, { context: GW_NOTIFICATION_MANAGER_CONTEXT });

	override render() {
		return html`<button @click=${this.#run}>${this.manifest?.meta?.label}</button>`;
	}

	#content(heading: string, options: { stackable?: boolean; closable?: boolean } = {}) {
		const content = document.createElement('gw-sandbox-content') as GwSandboxContentElement;
		content.heading = heading;
		content.stackable = options.stackable ?? false;
		content.closable = options.closable ?? false;
		return content;
	}

	#openModal(layout: GwModalLayout, heading: string) {
		const content = this.#content(heading, { stackable: true, closable: true });
		const handle = this.#modals.value!.open(content, { layout });
		content.addEventListener('close', () => handle.close());
		content.addEventListener('stack', () => this.#openModal('dialog', 'Stacked on top'));
	}

	#run = () => {
		const action = this.manifest?.meta?.action as Action;
		if (action === 'dialog') this.#openModal('dialog', 'A dialog');
		else if (action === 'drawer') this.#openModal('drawer', 'A drawer');
		else if (action === 'panel') {
			const content = this.#content('A panel', { closable: true });
			const handle = this.#panels.value!.open(content);
			content.addEventListener('close', () => handle.close());
		} else this.#notifications.value!.add(this.#content('A toast'), { duration: 3000 });
	};
}

customElements.define('gw-sandbox-button', GwSandboxButtonElement);
