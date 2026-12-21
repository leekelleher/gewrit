import { css, html, LitElement } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { ContextConsumer } from '../context/context.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT } from './notification-manager.ts';
import type { GwNotificationEntry } from './notification-manager.ts';

/** Shows notifications at the bottom right, in a polite live region. */
export class GwNotificationHostElement extends LitElement {
	static override styles = css`
		:host {
			position: fixed;
			right: 1rem;
			bottom: 1rem;
			z-index: 1000;
		}

		div[aria-live] {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
		}
	`;

	readonly #entries = new GwObserveController<readonly GwNotificationEntry[]>(this);

	// The context arrives when the element connects.
	protected readonly managerConsumer = new ContextConsumer(this, {
		context: GW_NOTIFICATION_MANAGER_CONTEXT,
		callback: (manager) => this.#entries.observe(manager.entries),
	});

	protected override render() {
		return html`<div aria-live="polite">
			${repeat(
				this.#entries.value ?? [],
				(entry) => entry.id,
				(entry) => html`<div class="item">${entry.element}</div>`,
			)}
		</div>`;
	}
}

customElements.define('gw-notification-host', GwNotificationHostElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-notification-host': GwNotificationHostElement;
	}
}
