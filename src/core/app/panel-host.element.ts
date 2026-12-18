import { css, html, LitElement, nothing } from 'lit';
import { ContextConsumer } from '../context/context.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_PANEL_MANAGER_CONTEXT } from './panel-manager.ts';
import type { GwPanelEntry } from './panel-manager.ts';

/** Docks the open panel on the right. It takes no space while no panel is open. */
export class GwPanelHostElement extends LitElement {
	static override styles = css`
		:host {
			display: flex;
		}

		aside {
			width: var(--gw-panel-width, 20rem);
			box-sizing: border-box;
			overflow: auto;
			border-left: 1px solid var(--gw-border, currentColor);
		}
	`;

	readonly #panel = new GwObserveController<GwPanelEntry | undefined>(this);

	// The context arrives when the element connects.
	protected readonly managerConsumer = new ContextConsumer(this, {
		context: GW_PANEL_MANAGER_CONTEXT,
		callback: (manager) => this.#panel.observe(manager.current),
	});

	protected override render() {
		const panel = this.#panel.value;
		return panel ? html`<aside aria-label="Panel">${panel.element}</aside>` : nothing;
	}
}

customElements.define('gw-panel-host', GwPanelHostElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-panel-host': GwPanelHostElement;
	}
}
