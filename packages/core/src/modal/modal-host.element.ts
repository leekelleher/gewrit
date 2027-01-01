import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { ContextConsumer } from '../context/context.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_MODAL_MANAGER_CONTEXT } from './modal-manager.ts';
import type { GwModalEntry } from './modal-manager.ts';

/** Shows the open modals as native `<dialog>` elements. The browser traps focus and stacks them. */
export class GwModalHostElement extends LitElement {
	static override styles = css`
		dialog {
			color: inherit;
			background: var(--gw-surface, Canvas);
			border: 1px solid var(--gw-border, currentColor);
			border-radius: 0.5rem;
			padding: 0;
			max-width: min(40rem, 100vw);
		}

		dialog.top {
			margin: 6vh auto auto;
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #entries = new GwObserveController<readonly GwModalEntry[]>(this);

	// The context arrives when the element connects.
	protected readonly managerConsumer = new ContextConsumer(this, {
		context: GW_MODAL_MANAGER_CONTEXT,
		callback: (manager) => this.#entries.observe(manager.entries),
	});

	/** A click on the backdrop has the dialog itself as its target. A click on the content has something inside it. */
	#lightDismiss(event: MouseEvent, entry: GwModalEntry): void {
		if (entry.lightDismiss && event.target === event.currentTarget) entry.close();
	}

	protected override updated(): void {
		for (const dialog of this.renderRoot.querySelectorAll<HTMLDialogElement>('dialog:not([open])')) dialog.showModal();
	}

	protected override render() {
		return html`${repeat(
			this.#entries.value ?? [],
			(entry) => entry.id,
			// Escape closes the top dialog natively. The `close` event then removes its entry.
			(entry) =>
				html`<dialog
					class=${entry.layout}
					aria-label=${entry.label ? this.#localize.string(entry.label) : nothing}
					@click=${(event: MouseEvent) => this.#lightDismiss(event, entry)}
					@close=${() => entry.close()}
				>
					${entry.element}
				</dialog>`,
		)}`;
	}
}

customElements.define('gw-modal-host', GwModalHostElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-modal-host': GwModalHostElement;
	}
}
