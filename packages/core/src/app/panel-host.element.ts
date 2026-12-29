import { css, html, LitElement, nothing } from 'lit';
import { ContextConsumer } from '../context/context.ts';
import { GwLocalizeController } from '../localization/localize.controller.ts';
import { GwObserveController } from '../observe/observe.controller.ts';
import { GW_PANEL_MANAGER_CONTEXT } from '../panel/panel-manager.ts';
import type { GwPanelEntry, GwPanelManager } from '../panel/panel-manager.ts';
import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwTextInputContext } from '../text-input/text-input-context.ts';

/**
 * Docks the open panel on the right, with its title and a close button. It takes no space while no panel is open,
 * and on a narrow screen it covers the workspace. It moves the focus into a panel that opens, and gives it back to
 * the text input when that panel closes.
 */
export class GwPanelHostElement extends LitElement {
	static override styles = css`
		:host {
			display: flex;
		}

		aside {
			display: flex;
			flex-direction: column;
			width: var(--gw-panel-width, 20rem);
			min-height: 0;
			box-sizing: border-box;
			border-left: 1px solid var(--gw-border, currentColor);
		}

		header {
			display: flex;
			justify-content: space-between;
			align-items: center;
			gap: 0.75rem;
			padding: 0 1rem;
			min-height: var(--gw-toolbar-height, 2.5rem);
		}

		h2 {
			margin: 0;
			font-size: inherit;
		}

		button {
			color: inherit;
			background: transparent;
			border: 0;
			padding: 0 0.25em;
			font: inherit;
			cursor: pointer;
		}

		.content {
			flex: 1;
			min-height: 0;
			overflow: auto;
		}

		@media (max-width: 40rem) {
			:host([open]) {
				position: absolute;
				inset: 0;
				background: var(--gw-bg, Canvas);
			}

			aside {
				width: 100%;
				border-left: 0;
			}
		}
	`;

	readonly #localize = new GwLocalizeController(this);
	readonly #panel = new GwObserveController<GwPanelEntry | undefined>(this);
	#manager?: GwPanelManager;
	#textInput?: GwTextInputContext;
	#shown?: GwPanelEntry;
	/** The focus was in the panel before the last render. */
	#hadFocus = false;

	constructor() {
		super();
		new ContextConsumer(this, {
			context: GW_PANEL_MANAGER_CONTEXT,
			callback: (manager) => {
				this.#manager = manager;
				this.#panel.observe(manager.current);
			},
		});
		new ContextConsumer(this, { context: GW_TEXT_INPUT_CONTEXT, callback: (value) => (this.#textInput = value) });
	}

	protected override willUpdate(): void {
		this.#hadFocus = this.matches(':focus-within');
	}

	protected override updated(): void {
		const entry = this.#panel.value;
		// A panel covers the workspace only while there is one: see the styles.
		this.toggleAttribute('open', !!entry);
		if (entry === this.#shown) return;
		this.#shown = entry;
		if (entry) void this.#focus(entry.element);
		else if (this.#hadFocus) this.#textInput?.current.get()?.focus();
	}

	async #focus(element: HTMLElement): Promise<void> {
		await (element as Partial<LitElement>).updateComplete;
		element.focus();
		if (!this.matches(':focus-within')) this.renderRoot.querySelector('button')?.focus();
	}

	#keydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		event.preventDefault();
		this.#manager?.close();
	}

	protected override render() {
		const panel = this.#panel.value;
		if (!panel) return nothing;
		const label = this.#localize.string(panel.label);
		return html`<aside aria-label=${label} @keydown=${this.#keydown}>
			<header>
				<h2>${label}</h2>
				<button type="button" aria-label=${this.#localize.term('gw_close')} @click=${() => this.#manager?.close()}>
					×
				</button>
			</header>
			<div class="content">${panel.element}</div>
		</aside>`;
	}
}

customElements.define('gw-panel-host', GwPanelHostElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-panel-host': GwPanelHostElement;
	}
}
