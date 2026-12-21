import { html, LitElement, nothing } from 'lit';
import { GW_KEYBINDINGS_CONTEXT } from '../commands/keybindings.controller.ts';
import { ContextConsumer } from '../context/context.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GwObserveController } from '../observe/observe.controller.ts';

/**
 * The footer item of the core. It says which chord waits for its second key, such as "Ctrl+K pressed. Waiting for
 * the second key.", and shows nothing the rest of the time.
 */
export class GwPendingChordElement extends LitElement {
	readonly #localize = new GwLocalizeController(this);
	readonly #pending = new GwObserveController<string | undefined>(this);

	// The keybindings arrive when the element connects.
	protected readonly keybindingsConsumer = new ContextConsumer(this, {
		context: GW_KEYBINDINGS_CONTEXT,
		callback: (keybindings) => this.#pending.observe(keybindings.pending),
	});

	protected override render() {
		const key = this.#pending.value;
		// A live region that is always there: assistive technology reads it when its text changes.
		return html`<span role="status">${key ? this.#localize.term('gw_chord_pending', key) : nothing}</span>`;
	}
}

customElements.define('gw-pending-chord', GwPendingChordElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-pending-chord': GwPendingChordElement;
	}
}
