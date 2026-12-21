import { css, html, LitElement, nothing } from 'lit';
import { ContextConsumer } from '../context/context.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_NOTIFICATION_MANAGER_CONTEXT } from './notification-manager.ts';
import type { GwStatusEntry } from './notification-manager.ts';

/**
 * The footer item of the core that shows the status: the message of the last `peek()`, with a dot in the colour of the
 * message. It sits at the right end of the footer, and shows nothing when there is no message. Its text is a live
 * region, which is always there, so that a screen reader announces each new message.
 */
export class GwStatusElement extends LitElement {
	static override styles = css`
		:host {
			margin-inline-start: auto;
		}

		.dot {
			display: inline-block;
			width: 0.5em;
			height: 0.5em;
			margin-inline-end: 0.5em;
			border-radius: 50%;
			background: currentColor;
		}

		.positive {
			background: var(--gw-positive);
		}

		.warning {
			background: var(--gw-warning);
		}

		.danger {
			background: var(--gw-danger);
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #entries = new GwObserveController<readonly GwStatusEntry[]>(this);

	// The notification manager arrives when the element connects.
	protected readonly managerConsumer = new ContextConsumer(this, {
		context: GW_NOTIFICATION_MANAGER_CONTEXT,
		callback: (manager) => this.#entries.observe(manager.statuses),
	});

	protected override render() {
		const data = this.#entries.value?.at(-1)?.data;
		return html`<span role="status"
			>${
				data
					? html`<span class="dot ${data.color ?? 'default'}" aria-hidden="true"></span
							>${this.#localize.string(data.message)}`
					: nothing
			}</span
		>`;
	}
}

customElements.define('gw-status', GwStatusElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-status': GwStatusElement;
	}
}
